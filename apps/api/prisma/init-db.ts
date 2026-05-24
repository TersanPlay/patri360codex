import { existsSync, unlinkSync } from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";

const dbPath = path.join(process.cwd(), "prisma", "dev.db");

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

console.log(`SQLite database initialized at ${dbPath}`);
