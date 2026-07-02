import { spawnSync } from "node:child_process";
import path from "node:path";

const command = process.platform === "win32" ? "npx.cmd" : "npx";
const testDbPath = path.join("prisma", "test.db");
const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: "file:./test.db",
  INIT_DB_PATH: testDbPath,
  JWT_SECRET: "patri360-test-secret-with-more-than-32-characters",
  WEB_ORIGIN: "http://localhost:5173",
  EMAIL_ENABLED: "false",
  EMAIL_DEFAULT_PROFILE: "institutional",
  PORT: "4000"
};

function run(args: string[]) {
  const executable = process.platform === "win32" ? "cmd.exe" : command;
  const executableArgs =
    process.platform === "win32"
      ? ["/d", "/s", "/c", [command, ...args].join(" ")]
      : args;

  const result = spawnSync(executable, executableArgs, {
    cwd: process.cwd(),
    env,
    stdio: "inherit"
  });

  if (result.error) {
    console.error(result.error);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run(["tsx", "prisma/init-db.ts"]);
run(["vitest", "run", "src"]);
