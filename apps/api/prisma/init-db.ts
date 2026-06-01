import { existsSync, unlinkSync } from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";

function resolveSqlitePath() {
  if (process.env.INIT_DB_PATH) {
    return path.isAbsolute(process.env.INIT_DB_PATH)
      ? process.env.INIT_DB_PATH
      : path.resolve(process.cwd(), process.env.INIT_DB_PATH);
  }

  const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
  if (!databaseUrl.startsWith("file:")) {
    throw new Error("init-db suporta apenas DATABASE_URL SQLite no formato file:.");
  }

  const rawPath = databaseUrl.slice("file:".length);
  if (path.isAbsolute(rawPath)) {
    return rawPath;
  }

  return path.resolve(process.cwd(), "prisma", rawPath);
}

const dbPath = resolveSqlitePath();
const isTestReset = process.env.NODE_ENV === "test" && Boolean(process.env.INIT_DB_PATH);
const isResetAllowed = process.env.ALLOW_DB_RESET === "true" || isTestReset;

if (!isResetAllowed) {
  throw new Error(
    [
      "Reset de banco bloqueado.",
      "Este script apaga e recria o arquivo SQLite local.",
      "Para resetar conscientemente, execute com ALLOW_DB_RESET=true.",
      "Para sincronizar schema sem apagar dados, use npm run db:push."
    ].join("\n")
  );
}

if (existsSync(dbPath)) {
  unlinkSync(dbPath);
}

const sql = execSync("npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script", {
  cwd: process.cwd(),
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"]
});

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys=OFF;");
db.exec(sql);
db.exec("PRAGMA foreign_keys=ON;");
db.close();

console.log(`SQLite database reset at ${dbPath}`);
