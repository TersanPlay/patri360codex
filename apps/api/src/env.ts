import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

let loaded = false;

function parseEnvFile(filePath: string) {
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const separator = line.indexOf("=");
    if (separator <= 0) continue;

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function loadLocalEnv() {
  if (loaded) return;
  loaded = true;

  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "apps/api/.env")
  ];

  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;

    if (typeof process.loadEnvFile === "function") {
      process.loadEnvFile(candidate);
    } else {
      parseEnvFile(candidate);
    }
  }
}
