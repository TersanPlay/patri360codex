import type { Prisma } from "@prisma/client";

export type AuditFilterInput = {
  action?: unknown;
  entity?: unknown;
  userId?: unknown;
  search?: unknown;
  sensitive?: unknown;
  dateFrom?: unknown;
  dateTo?: unknown;
  from?: unknown;
  to?: unknown;
};

const exactSensitiveActions = new Set([
  "LOGIN",
  "LOGOUT",
  "MFA_LOGIN",
  "MFA_ENABLE",
  "MFA_DISABLE",
  "PASSWORD_RESET_REQUEST",
  "PASSWORD_RESET_CONFIRM",
  "PASSWORD_ADMIN_RESET",
  "PASSWORD_AGENT_RESET",
  "BACKUP_CREATE",
  "BACKUP_AUTOMATIC_CREATE",
  "BACKUP_RESTORE",
  "BACKUP_DELETE",
  "BACKUP_RETENTION_PURGE",
  "CATEGORY_CREATE",
  "CATEGORY_UPDATE",
  "CATEGORY_DISABLE",
  "ASSET_CODE_GENERATE",
  "DEACTIVATE",
  "APPROVE",
  "REJECT",
  "CANCEL",
  "FINISH",
  "TRANSFER",
  "REQUEST"
]);

const sensitiveEntities = new Set(["User", "Setting", "Backup", "TransferRequest", "Maintenance", "Inventory", "AssetCategory"]);

export function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function isSensitiveAuditEvent(action: string, entity: string) {
  const normalizedAction = action.toUpperCase();
  if (exactSensitiveActions.has(normalizedAction)) return true;
  if (normalizedAction.includes("PASSWORD") || normalizedAction.includes("MFA") || normalizedAction.includes("BACKUP")) return true;
  if (normalizedAction.includes("CATEGORY")) return true;
  return sensitiveEntities.has(entity);
}

export function sensitiveAuditConditions(): Prisma.AuditLogWhereInput[] {
  return [
    { action: { in: Array.from(exactSensitiveActions) } },
    { action: { contains: "PASSWORD" } },
    { action: { contains: "MFA" } },
    { action: { contains: "BACKUP" } },
    { action: { contains: "CATEGORY" } },
    { entity: { in: Array.from(sensitiveEntities) } }
  ];
}

export function auditDateRange(filters: AuditFilterInput) {
  const fromValue = text(filters.dateFrom) ?? text(filters.from);
  const toValue = text(filters.dateTo) ?? text(filters.to);
  const from = parseDate(fromValue, false);
  const to = parseDate(toValue, true);
  return {
    from,
    to,
    invalid: Boolean((fromValue && !from) || (toValue && !to))
  };
}

export function buildAuditWhere(tenantId: string, filters: AuditFilterInput): Prisma.AuditLogWhereInput {
  const range = auditDateRange(filters);
  const search = text(filters.search);
  const sensitive = text(filters.sensitive);
  const sensitiveConditions = sensitiveAuditConditions();
  const andConditions: Prisma.AuditLogWhereInput[] = [];

  if (search) {
    andConditions.push({
      OR: [
        { action: { contains: search } },
        { entity: { contains: search } },
        { entityId: { contains: search } },
        { metadata: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { email: { contains: search } } }
      ]
    });
  }

  if (sensitive === "true" || sensitive === "1") {
    andConditions.push({ OR: sensitiveConditions });
  }

  if (sensitive === "false" || sensitive === "0") {
    andConditions.push({ NOT: { OR: sensitiveConditions } });
  }

  return {
    tenantId,
    ...(text(filters.action) ? { action: text(filters.action) } : {}),
    ...(text(filters.entity) ? { entity: text(filters.entity) } : {}),
    ...(text(filters.userId) ? { userId: text(filters.userId) } : {}),
    ...(range.from || range.to
      ? {
          createdAt: {
            ...(range.from ? { gte: range.from } : {}),
            ...(range.to ? { lte: range.to } : {})
          }
        }
      : {}),
    ...(andConditions.length ? { AND: andConditions } : {})
  };
}

function parseDate(value: string | undefined, endOfDay: boolean) {
  if (!value) return undefined;
  const date = new Date(`${value}T${endOfDay ? "23:59:59" : "00:00:00"}`);
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}
