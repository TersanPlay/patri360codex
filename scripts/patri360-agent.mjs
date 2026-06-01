#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptRoot, "..");
const runtimeRoot = path.join(repoRoot, "runtime", "agent");
const logRoot = path.join(runtimeRoot, "logs");
const pidRoot = path.join(runtimeRoot, "pids");
const agentLog = path.join(logRoot, "agent.log");
const apiLog = path.join(logRoot, "api.log");
const webLog = path.join(logRoot, "web.log");
const agentPidFile = path.join(pidRoot, "agent.pid");
const apiPidFile = path.join(pidRoot, "api.pid");
const webPidFile = path.join(pidRoot, "web.pid");
const isWindows = process.platform === "win32";

mkdirSync(logRoot, { recursive: true });
mkdirSync(pidRoot, { recursive: true });

const options = parseArgs(process.argv.slice(2));
const apiPort = Number(options["api-port"] ?? 4000);
const webPort = Number(options["web-port"] ?? 5174);
const legacyWebPort = Number(options["legacy-web-port"] ?? 5173);
const webHost = String(options["web-host"] ?? "127.0.0.1");
const intervalSeconds = Number(options.interval ?? 10);
const databaseUrl = `file:${path.join(repoRoot, "apps", "api", "prisma", "dev.db").replace(/\\/g, "/")}`;
const webOrigin = `http://localhost:${webPort}`;

function parseArgs(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = args[index + 1];
    if (next && !next.startsWith("--")) {
      parsed[key] = next;
      index += 1;
    } else {
      parsed[key] = true;
    }
  }
  return parsed;
}

function log(message, level = "INFO") {
  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  const line = `[${timestamp}] [${level}] ${message}`;
  appendFileSync(agentLog, `${line}${os.EOL}`);
  console.log(line);
}

function readPid(filePath) {
  if (!existsSync(filePath)) return null;
  const raw = readFileSync(filePath, "utf8").trim();
  const pid = Number.parseInt(raw, 10);
  return Number.isInteger(pid) ? pid : null;
}

function writePid(filePath, pid) {
  writeFileSync(filePath, `${pid}${os.EOL}`, "utf8");
}

function removePid(filePath) {
  rmSync(filePath, { force: true });
}

function isProcessAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function commandExists(command) {
  const result = spawnSync(isWindows ? "where" : "command", isWindows ? [command] : ["-v", command], {
    shell: !isWindows,
    stdio: "ignore"
  });
  return result.status === 0;
}

function stopProcessTree(pid) {
  if (!pid || !isProcessAlive(pid)) return;
  if (isWindows) {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }

  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      return;
    }
  }

  const deadline = Date.now() + 2500;
  while (Date.now() < deadline && isProcessAlive(pid)) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  }

  if (isProcessAlive(pid)) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // Process already gone.
      }
    }
  }
}

function stopManagedService(name, pidFile) {
  const pid = readPid(pidFile);
  if (pid && isProcessAlive(pid)) {
    log(`Encerrando ${name} gerenciado pelo agente. PID supervisor: ${pid}`);
    stopProcessTree(pid);
  }
  removePid(pidFile);
}

function getCommandLine(pid) {
  if (!pid) return "";
  if (isWindows) {
    const result = spawnSync("wmic", ["process", "where", `ProcessId=${pid}`, "get", "CommandLine", "/value"], {
      encoding: "utf8"
    });
    return result.stdout || "";
  }

  try {
    return readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ");
  } catch {
    return "";
  }
}

function isOwnedByRepo(pid) {
  const commandLine = getCommandLine(pid).toLowerCase();
  const repo = repoRoot.toLowerCase();
  const repoUnix = repoRoot.replace(/\\/g, "/").toLowerCase();
  return commandLine.includes(repo) || commandLine.includes(repoUnix) || commandLine.includes("@patrimonio360") || commandLine.includes("patrimonio360");
}

function parsePortOwnerFromNetstat(port) {
  const args = isWindows ? ["-ano", "-p", "tcp"] : ["-tulpn"];
  const result = spawnSync("netstat", args, { encoding: "utf8" });
  if (result.status !== 0) return null;
  for (const line of result.stdout.split(/\r?\n/)) {
    if (!line.includes(String(port)) || !/listen/i.test(line)) continue;
    if (isWindows) {
      const match = line.match(/\s(\d+)\s*$/);
      if (match) return Number.parseInt(match[1], 10);
    } else {
      const match = line.match(/\s(\d+)\/[^\s]+/);
      if (match) return Number.parseInt(match[1], 10);
    }
  }
  return null;
}

function getPortOwnerPid(port) {
  if (!isWindows && commandExists("lsof")) {
    const result = spawnSync("lsof", ["-ti", `tcp:${port}`, "-sTCP:LISTEN"], { encoding: "utf8" });
    const pid = Number.parseInt(result.stdout.trim().split(/\s+/)[0], 10);
    if (Number.isInteger(pid)) return pid;
  }

  if (!isWindows && commandExists("ss")) {
    const result = spawnSync("ss", ["-ltnp"], { encoding: "utf8" });
    for (const line of result.stdout.split(/\r?\n/)) {
      if (!line.includes(`:${port}`)) continue;
      const match = line.match(/pid=(\d+)/);
      if (match) return Number.parseInt(match[1], 10);
    }
  }

  if (commandExists("netstat")) {
    return parsePortOwnerFromNetstat(port);
  }

  return null;
}

function stopPortOwner(name, port, killPorts = false) {
  const owner = getPortOwnerPid(port);
  if (!owner) return;
  if (killPorts || isOwnedByRepo(owner)) {
    log(`Encerrando ${name} antigo na porta ${port}. PID: ${owner}`);
    stopProcessTree(owner);
    return;
  }
  log(`${name} na porta ${port} pertence ao PID ${owner} e nao foi encerrado sem --kill-ports.`, "WARN");
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitPortFree(port) {
  for (let index = 0; index < 20; index += 1) {
    if (!getPortOwnerPid(port)) return true;
    await sleep(500);
  }
  return false;
}

function httpOk(url) {
  return new Promise((resolve) => {
    const request = http.get(url, { timeout: 3000 }, (response) => {
      response.resume();
      resolve(response.statusCode >= 200 && response.statusCode < 500);
    });
    request.on("timeout", () => {
      request.destroy();
      resolve(false);
    });
    request.on("error", () => resolve(false));
  });
}

async function waitHealth(name, url, seconds = 35) {
  for (let index = 0; index < seconds; index += 1) {
    if (await httpOk(url)) {
      log(`${name} respondeu em ${url}.`);
      return true;
    }
    await sleep(1000);
  }
  log(`${name} nao respondeu em ${url} apos ${seconds}s.`, "WARN");
  return false;
}

function preflight() {
  if (!existsSync(path.join(repoRoot, "node_modules"))) {
    log("Dependencias nao encontradas. Execute npm install ou npm run setup antes do agente.", "ERROR");
    return false;
  }
  return true;
}

function startManagedCommand(name, command, args, env, pidFile, serviceLog) {
  appendFileSync(serviceLog, `${os.EOL}===== ${name} iniciado pelo Patri360 Agent em ${new Date().toISOString()} =====${os.EOL}`);
  let child;
  const logFd = openSync(serviceLog, "a");
  if (isWindows) {
    child = spawn("cmd.exe", ["/d", "/c", command, ...args], {
      cwd: repoRoot,
      env: { ...process.env, ...env },
      detached: true,
      stdio: ["ignore", logFd, logFd],
      windowsHide: true
    });
  } else {
    child = spawn(command, args, {
      cwd: repoRoot,
      env: { ...process.env, ...env },
      stdio: ["ignore", logFd, logFd],
      detached: true
    });
  }
  child.unref();
  closeSync(logFd);
  writePid(pidFile, child.pid);
  log(`${name} iniciado. PID supervisor: ${child.pid}`);
}

function startApi() {
  startManagedCommand(
    "API",
    "npm",
    ["run", "dev", "-w", "@patrimonio360/api"],
    { DATABASE_URL: databaseUrl, PORT: String(apiPort), WEB_ORIGIN: webOrigin },
    apiPidFile,
    apiLog
  );
}

function startWeb() {
  startManagedCommand(
    "Frontend",
    "npm",
    ["run", "dev", "-w", "@patrimonio360/web", "--", "--host", webHost, "--port", String(webPort)],
    {},
    webPidFile,
    webLog
  );
}

async function ensureService(name, healthUrl, port, pidFile, starter) {
  if (await httpOk(healthUrl)) return;
  log(`${name} nao respondeu em ${healthUrl}. Verificando reinicio.`, "WARN");
  stopManagedService(name, pidFile);
  stopPortOwner(name, port, Boolean(options["kill-ports"]));
  if (!(await waitPortFree(port))) {
    log(`${name} nao foi iniciado porque a porta ${port} continuou ocupada.`, "WARN");
    return;
  }
  starter();
}

async function restartDevelopmentServices() {
  log("Reinicio sob demanda solicitado pelo chat/desenvolvimento.");
  stopManagedService("API", apiPidFile);
  stopManagedService("Frontend", webPidFile);
  stopPortOwner("API", apiPort, Boolean(options["kill-ports"]));
  stopPortOwner("Frontend", webPort, Boolean(options["kill-ports"]));
  if (legacyWebPort !== webPort) stopPortOwner("Frontend legado", legacyWebPort, Boolean(options["kill-ports"]));

  await waitPortFree(apiPort);
  await waitPortFree(webPort);
  if (legacyWebPort !== webPort) await waitPortFree(legacyWebPort);

  if (!preflight()) process.exit(1);

  startApi();
  startWeb();

  const apiOk = await waitHealth("API", `http://127.0.0.1:${apiPort}/api/health`);
  const webOk = await waitHealth("Frontend", `http://127.0.0.1:${webPort}`);
  if (!(apiOk && webOk)) process.exit(1);
}

async function status() {
  const agentPid = readPid(agentPidFile);
  const apiPid = readPid(apiPidFile);
  const webPid = readPid(webPidFile);
  const apiHealth = (await httpOk(`http://127.0.0.1:${apiPort}/api/health`)) ? "OK" : "falhou";
  const webHealth = (await httpOk(`http://127.0.0.1:${webPort}`)) ? "OK" : "falhou";
  const legacy = (await httpOk(`http://127.0.0.1:${legacyWebPort}`)) ? "ativo" : "inativo";

  console.log("Patri360 Dev Agent");
  console.log(`Repo: ${repoRoot}`);
  console.log("Modo: sob demanda pelo chat/desenvolvimento");
  console.log(`Supervisor: ${formatAlive(agentPid)}`);
  console.log(`API: ${formatAlive(apiPid)} | health: ${apiHealth}`);
  console.log(`Frontend: ${formatAlive(webPid)} | health: ${webHealth}`);
  console.log(`Frontend legado ${legacyWebPort}: ${legacy}`);
  console.log(`Logs: ${logRoot}`);

  if (existsSync(agentLog)) {
    const lines = readFileSync(agentLog, "utf8").trim().split(/\r?\n/).slice(-12);
    console.log("");
    console.log("Ultimas linhas do agente:");
    for (const line of lines) console.log(line);
  }
}

function formatAlive(pid) {
  if (!pid) return "sem pid";
  return isProcessAlive(pid) ? `PID ${pid} ativo` : `PID ${pid} parado`;
}

async function stopServices() {
  log("Solicitado stop do Patri360 Agent.");
  stopManagedService("API", apiPidFile);
  stopManagedService("Frontend", webPidFile);
  if (options["kill-ports"]) {
    stopPortOwner("API", apiPort, true);
    stopPortOwner("Frontend", webPort, true);
    if (legacyWebPort !== webPort) stopPortOwner("Frontend legado", legacyWebPort, true);
  }
  removePid(agentPidFile);
  log("Servicos gerenciados encerrados.");
}

async function runMonitor() {
  if (!options.once) {
    const existingAgentPid = readPid(agentPidFile);
    if (existingAgentPid && existingAgentPid !== process.pid && isProcessAlive(existingAgentPid)) {
      log(`Patri360 Agent ja esta em execucao no PID ${existingAgentPid}.`, "WARN");
      return;
    }
    writePid(agentPidFile, process.pid);
  }

  log(`Patri360 Agent iniciado. API=${apiPort}, Web=${webPort}, intervalo=${intervalSeconds}s.`);
  if (!preflight()) process.exit(1);

  do {
    await ensureService("API", `http://127.0.0.1:${apiPort}/api/health`, apiPort, apiPidFile, startApi);
    await ensureService("Frontend", `http://127.0.0.1:${webPort}`, webPort, webPidFile, startWeb);
    if (options.once) {
      log("Verificacao unica concluida.");
      break;
    }
    await sleep(intervalSeconds * 1000);
  } while (true);
}

if (options.status) {
  await status();
} else if (options.stop) {
  await stopServices();
} else if (options.restart) {
  await restartDevelopmentServices();
  log("Reinicio sob demanda concluido.");
} else {
  await runMonitor();
}
