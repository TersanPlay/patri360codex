import { existsSync } from "node:fs";
import { copyFile, mkdir, rm, stat, unlink } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { prisma } from "../db.js";
import { auditLog } from "./audit.js";
import { getSettingValue, normalizeSettingValue } from "./settings.js";

export type BackupType = "MANUAL" | "AUTOMATICO" | "PRE_RESTORE";
export type BackupStatus = "PROCESSANDO" | "SUCESSO" | "ERRO";

function backupError(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

function timestampForFilename(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

function resolveSqlitePath() {
  const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
  if (!databaseUrl.startsWith("file:")) {
    throw backupError("Backup SQLite disponivel apenas para DATABASE_URL no formato file:.");
  }

  const rawPath = databaseUrl.slice("file:".length);
  if (path.isAbsolute(rawPath)) return rawPath;
  return path.resolve(process.cwd(), "prisma", rawPath);
}

function backupDirectory() {
  return process.env.BACKUP_DIR
    ? path.resolve(process.cwd(), process.env.BACKUP_DIR)
    : path.resolve(process.cwd(), "backups");
}

function assertSafeBackupFilename(filename: string) {
  if (!/^[A-Za-z0-9_.-]+$/.test(filename)) {
    throw backupError("Nome de arquivo de backup invalido.", 400);
  }
}

export function backupFilePath(filename: string) {
  assertSafeBackupFilename(filename);
  const directory = backupDirectory();
  const filePath = path.resolve(directory, filename);
  if (!filePath.startsWith(directory)) {
    throw backupError("Caminho de backup invalido.", 400);
  }
  return filePath;
}

function formatBytes(value: number) {
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(2)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(2)} KB`;
  return `${value} B`;
}

async function safeUnlink(filePath: string) {
  await unlink(filePath).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}

async function checkpointSqlite() {
  await prisma.$executeRawUnsafe("PRAGMA wal_checkpoint(FULL)").catch(() => undefined);
}

async function backupFileStat(filename: string) {
  const filePath = backupFilePath(filename);
  if (!existsSync(filePath)) return null;
  return stat(filePath);
}

async function reconcileBackupFileMetadata(tenantId: string) {
  const backups = await prisma.backup.findMany({ where: { tenantId } });
  const now = Date.now();

  for (const backup of backups) {
    const fileStat = await backupFileStat(backup.filename);
    if (!fileStat) continue;

    const isStaleProcessing = backup.status === "PROCESSANDO" && now - backup.createdAt.getTime() > 60_000;
    const hasWrongSize = backup.size !== fileStat.size;
    if (!isStaleProcessing && !hasWrongSize) continue;

    await prisma.backup.update({
      where: { id: backup.id },
      data: {
        status: isStaleProcessing ? (fileStat.size > 0 ? "SUCESSO" : "ERRO") : backup.status,
        size: fileStat.size,
        notes: isStaleProcessing && fileStat.size <= 0 ? "Backup processando expirou com arquivo vazio." : backup.notes,
        completedAt: backup.completedAt ?? (isStaleProcessing ? backup.createdAt : undefined)
      }
    });
  }
}

function compactCommandOutput(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 500);
}

async function syncRestoredSqliteSchema() {
  const npxCommand = process.platform === "win32" ? "npx.cmd" : "npx";
  const prismaArgs = ["prisma", "db", "push", "--skip-generate"];
  const command = process.platform === "win32" ? "cmd.exe" : npxCommand;
  const args =
    process.platform === "win32"
      ? ["/d", "/s", "/c", [npxCommand, ...prismaArgs].join(" ")]
      : prismaArgs;

  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PRISMA_HIDE_UPDATE_MESSAGE: "true",
        NO_COLOR: "1"
      },
      stdio: ["ignore", "pipe", "pipe"]
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];

    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      const output = compactCommandOutput(Buffer.concat([...stderr, ...stdout]).toString("utf8"));
      reject(backupError(`Banco restaurado, mas a sincronizacao do schema falhou. ${output}`, 500));
    });
  });
}

async function retentionLimit(tenantId: string) {
  const raw = await getSettingValue(tenantId, "sistema", "backupRetencao");
  const parsed = Number.parseInt(raw ?? "5", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5;
}

export async function applyBackupRetention(tenantId: string) {
  const limit = await retentionLimit(tenantId);
  const automaticBackups = await prisma.backup.findMany({
    where: { tenantId, type: "AUTOMATICO", status: "SUCESSO" },
    orderBy: { createdAt: "desc" }
  });
  const expired = automaticBackups.slice(limit);

  for (const backup of expired) {
    await safeUnlink(backupFilePath(backup.filename));
    await prisma.backup.delete({ where: { id: backup.id } });
  }

  if (expired.length > 0) {
    await auditLog({
      tenantId,
      action: "BACKUP_RETENTION_PURGE",
      entity: "Backup",
      metadata: { count: expired.length, retention: limit }
    });
  }

  return expired.length;
}

export async function createBackup(input: {
  tenantId: string;
  userId?: string | null;
  type: BackupType;
  notes?: string;
}) {
  const dbPath = resolveSqlitePath();
  if (!existsSync(dbPath)) throw backupError("Banco SQLite local nao encontrado.", 500);

  await mkdir(backupDirectory(), { recursive: true });

  const filename = `patri360-${input.type.toLowerCase()}-${timestampForFilename()}.sqlite`;
  const targetPath = backupFilePath(filename);
  const backup = await prisma.backup.create({
    data: {
      tenantId: input.tenantId,
      userId: input.userId ?? undefined,
      filename,
      type: input.type,
      status: "PROCESSANDO",
      notes: input.notes
    }
  });

  try {
    await checkpointSqlite();
    await copyFile(dbPath, targetPath);
    let fileStat = await stat(targetPath);
    if (fileStat.size <= 0) {
      throw backupError("Backup gerado com arquivo vazio.", 500);
    }
    let data = await prisma.backup.update({
      where: { id: backup.id },
      data: { status: "SUCESSO", size: fileStat.size, completedAt: new Date() },
      include: { user: { select: { name: true, email: true } } }
    });

    await checkpointSqlite();
    await copyFile(dbPath, targetPath);
    const finalStat = await stat(targetPath);
    if (finalStat.size <= 0) {
      throw backupError("Backup gerado com arquivo vazio.", 500);
    }
    if (finalStat.size !== fileStat.size) {
      fileStat = finalStat;
      data = await prisma.backup.update({
        where: { id: backup.id },
        data: { size: fileStat.size },
        include: { user: { select: { name: true, email: true } } }
      });
      await checkpointSqlite();
      await copyFile(dbPath, targetPath);
    }

    await auditLog({
      tenantId: input.tenantId,
      userId: input.userId ?? undefined,
      action: input.type === "AUTOMATICO" ? "BACKUP_AUTOMATIC_CREATE" : "BACKUP_CREATE",
      entity: "Backup",
      entityId: data.id,
      metadata: { filename: data.filename, type: data.type, size: data.size }
    });

    if (input.type === "AUTOMATICO") {
      await applyBackupRetention(input.tenantId);
    }

    return data;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao gerar backup.";
    await prisma.backup.update({
      where: { id: backup.id },
      data: {
        status: "ERRO",
        notes: message,
        completedAt: new Date()
      }
    });
    await safeUnlink(targetPath);
    throw backupError(message, 500);
  }
}

export async function getBackupOverview(tenantId: string) {
  await reconcileBackupFileMetadata(tenantId);
  const backups = await prisma.backup.findMany({
    where: { tenantId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" }
  });
  const lastBackup = backups.find((backup) => backup.status === "SUCESSO") ?? backups[0] ?? null;
  const totalSize = backups.reduce((sum, backup) => sum + backup.size, 0);

  return {
    summary: {
      lastBackup,
      totalBackups: backups.length,
      totalSize,
      totalSizeLabel: formatBytes(totalSize),
      settings: {
        backupAutomatico: await getSettingValue(tenantId, "sistema", "backupAutomatico"),
        backupHorario: await getSettingValue(tenantId, "sistema", "backupHorario"),
        backupRetencao: await getSettingValue(tenantId, "sistema", "backupRetencao")
      }
    },
    data: backups
  };
}

export async function findBackupForDownload(tenantId: string, id: string) {
  await reconcileBackupFileMetadata(tenantId);
  const backup = await prisma.backup.findFirst({
    where: { id, tenantId },
    include: { user: { select: { name: true, email: true } } }
  });
  if (!backup) throw backupError("Backup nao encontrado.", 404);
  if (backup.status !== "SUCESSO") throw backupError("Backup indisponivel para download.", 400);
  if (backup.size <= 0) throw backupError("Backup sem conteudo valido para download ou restauracao.", 400);
  const filePath = backupFilePath(backup.filename);
  if (!existsSync(filePath)) throw backupError("Arquivo de backup nao encontrado.", 404);
  const fileStat = await stat(filePath);
  if (fileStat.size <= 0) throw backupError("Arquivo de backup vazio.", 400);
  return { backup, filePath };
}

export async function deleteBackup(tenantId: string, userId: string, id: string) {
  const backup = await prisma.backup.findFirst({ where: { id, tenantId } });
  if (!backup) throw backupError("Backup nao encontrado.", 404);
  await safeUnlink(backupFilePath(backup.filename));
  await prisma.backup.delete({ where: { id: backup.id } });
  await auditLog({
    tenantId,
    userId,
    action: "BACKUP_DELETE",
    entity: "Backup",
    entityId: backup.id,
    metadata: { filename: backup.filename, type: backup.type }
  });
  return { ok: true };
}

async function auditRestoreAfterReconnect(input: {
  tenantId: string;
  userId?: string;
  backupId: string;
  filename: string;
}) {
  try {
    await prisma.$connect();
    const tenant = await prisma.tenant.findUnique({ where: { id: input.tenantId }, select: { id: true } });
    if (!tenant) return;
    const user = input.userId
      ? await prisma.user.findUnique({ where: { id: input.userId }, select: { id: true } })
      : null;
    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        userId: user?.id,
        action: "BACKUP_RESTORE",
        entity: "Backup",
        entityId: input.backupId,
        metadata: JSON.stringify({ filename: input.filename, restoredAt: new Date().toISOString() })
      }
    });
  } catch (error) {
    console.warn("Nao foi possivel registrar auditoria apos restauracao.", error);
  }
}

export async function restoreBackup(input: {
  tenantId: string;
  userId: string;
  id: string;
  confirm: string;
}) {
  if (input.confirm !== "RESTAURAR") {
    throw backupError("Confirme a restauracao enviando RESTAURAR.", 400);
  }

  const { backup, filePath } = await findBackupForDownload(input.tenantId, input.id);
  const safetyBackup = await createBackup({
    tenantId: input.tenantId,
    userId: input.userId,
    type: "PRE_RESTORE",
    notes: `Backup automatico antes de restaurar ${backup.filename}`
  });

  const dbPath = resolveSqlitePath();
  await prisma.$disconnect();
  try {
    await copyFile(filePath, dbPath);
    await rm(`${dbPath}-wal`, { force: true }).catch(() => undefined);
    await rm(`${dbPath}-shm`, { force: true }).catch(() => undefined);
    await syncRestoredSqliteSchema();
    await auditRestoreAfterReconnect({
      tenantId: input.tenantId,
      userId: input.userId,
      backupId: backup.id,
      filename: backup.filename
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao restaurar backup.";
    await prisma.$disconnect();
    await copyFile(backupFilePath(safetyBackup.filename), dbPath).catch(() => undefined);
    await rm(`${dbPath}-wal`, { force: true }).catch(() => undefined);
    await rm(`${dbPath}-shm`, { force: true }).catch(() => undefined);
    throw backupError(message, 500);
  }

  return {
    ok: true,
    restoredBackupId: backup.id,
    schemaSynced: true,
    restartRecommended: true
  };
}

export async function updateBackupSettings(input: {
  tenantId: string;
  userId: string;
  backupAutomatico: unknown;
  backupHorario: unknown;
  backupRetencao: unknown;
}) {
  const items = [
    {
      section: "sistema",
      key: "backupAutomatico",
      value: normalizeSettingValue("sistema", "backupAutomatico", input.backupAutomatico)
    },
    {
      section: "sistema",
      key: "backupHorario",
      value: normalizeSettingValue("sistema", "backupHorario", input.backupHorario)
    },
    {
      section: "sistema",
      key: "backupRetencao",
      value: normalizeSettingValue("sistema", "backupRetencao", input.backupRetencao)
    }
  ];

  await Promise.all(
    items.map((item) =>
      prisma.setting.upsert({
        where: {
          tenantId_section_key: {
            tenantId: input.tenantId,
            section: item.section,
            key: item.key
          }
        },
        create: { tenantId: input.tenantId, ...item },
        update: { value: item.value }
      })
    )
  );

  await auditLog({
    tenantId: input.tenantId,
    userId: input.userId,
    action: "UPDATE",
    entity: "Setting",
    metadata: { backupSettings: items }
  });

  return getBackupOverview(input.tenantId);
}

export async function runAutomaticBackupIfDue(now = new Date()) {
  const tenants = await prisma.tenant.findMany({ select: { id: true } });
  const executed: string[] = [];

  for (const tenant of tenants) {
    const enabled = await getSettingValue(tenant.id, "sistema", "backupAutomatico");
    if (enabled !== "ativo") continue;

    const schedule = await getSettingValue(tenant.id, "sistema", "backupHorario");
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    if (schedule !== currentTime) continue;

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const existing = await prisma.backup.findFirst({
      where: {
        tenantId: tenant.id,
        type: "AUTOMATICO",
        createdAt: { gte: startOfDay }
      },
      select: { id: true }
    });
    if (existing) continue;

    await createBackup({
      tenantId: tenant.id,
      type: "AUTOMATICO",
      notes: "Backup automatico diario"
    });
    executed.push(tenant.id);
  }

  return executed;
}

export function startBackupScheduler() {
  const interval = setInterval(() => {
    void runAutomaticBackupIfDue().catch((error) => {
      console.error("Falha no scheduler de backup.", error);
    });
  }, 60_000);
  interval.unref?.();
  return interval;
}
