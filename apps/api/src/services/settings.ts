import { prisma } from "../db.js";

export type SettingKind = "text" | "number" | "toggle" | "select" | "color";

export type SettingDefinition = {
  section: string;
  key: string;
  defaultValue: string;
  kind: SettingKind;
  options?: string[];
};

export const settingCatalog: SettingDefinition[] = [
  { section: "perfil", key: "orgao", defaultValue: "Patrimonio360", kind: "text" },
  { section: "perfil", key: "unidadeGestora", defaultValue: "Administracao Geral", kind: "text" },
  { section: "perfil", key: "responsavelPatrimonio", defaultValue: "Administrador Patrimonial", kind: "text" },
  { section: "notificacoes", key: "email", defaultValue: "ativo", kind: "toggle" },
  { section: "notificacoes", key: "whatsapp", defaultValue: "ativo", kind: "toggle" },
  { section: "notificacoes", key: "push", defaultValue: "ativo", kind: "toggle" },
  { section: "notificacoes", key: "alertaManutencao", defaultValue: "ativo", kind: "toggle" },
  { section: "notificacoes", key: "alertaInventario", defaultValue: "ativo", kind: "toggle" },
  { section: "seguranca", key: "sessaoHoras", defaultValue: "8", kind: "number" },
  { section: "seguranca", key: "exigirMfaGestores", defaultValue: "inativo", kind: "toggle" },
  {
    section: "seguranca",
    key: "politicaSenha",
    defaultValue: "forte",
    kind: "select",
    options: ["basica", "forte", "rigorosa"]
  },
  { section: "sistema", key: "codigoPrefixo", defaultValue: "PAT", kind: "text" },
  {
    section: "sistema",
    key: "etiquetaPadrao",
    defaultValue: "60mm",
    kind: "select",
    options: ["40mm", "60mm", "80mm", "a4"]
  },
  {
    section: "sistema",
    key: "formatoRelatorio",
    defaultValue: "PDF",
    kind: "select",
    options: ["PDF", "CSV", "XLSX"]
  },
  { section: "sistema", key: "bloquearInventarioConcluido", defaultValue: "ativo", kind: "toggle" },
  { section: "sistema", key: "backupAutomatico", defaultValue: "ativo", kind: "toggle" },
  { section: "sistema", key: "backupHorario", defaultValue: "02:00", kind: "text" },
  { section: "sistema", key: "backupRetencao", defaultValue: "5", kind: "number" },
  { section: "aparencia", key: "background", defaultValue: "#fdfdfd", kind: "color" },
  { section: "aparencia", key: "accentColor", defaultValue: "#0f766e", kind: "color" },
  {
    section: "aparencia",
    key: "densidade",
    defaultValue: "confortavel",
    kind: "select",
    options: ["compacta", "confortavel", "espacosa"]
  },
  { section: "aparencia", key: "fonteTecnica", defaultValue: "ativo", kind: "toggle" }
];

export function settingIdentity(section: string, key: string) {
  return `${section}.${key}`;
}

const catalogByKey = new Map(settingCatalog.map((definition) => [settingIdentity(definition.section, definition.key), definition]));

function getDefinition(section: string, key: string) {
  return catalogByKey.get(settingIdentity(section, key));
}

function settingError(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function defaultValueFor(definition: SettingDefinition, tenantName?: string) {
  if (definition.section === "perfil" && definition.key === "orgao" && tenantName) {
    return tenantName;
  }
  return definition.defaultValue;
}

export function normalizeSettingValue(section: string, key: string, value: unknown) {
  const definition = getDefinition(section, key);
  if (!definition) {
    throw settingError(`Configuracao desconhecida: ${section}.${key}`);
  }

  const text = String(value ?? "").trim();

  if (definition.kind === "toggle") {
    if (["ativo", "inativo"].includes(text)) return text;
    throw settingError(`Valor invalido para ${section}.${key}. Use ativo ou inativo.`);
  }

  if (definition.kind === "select") {
    if (section === "sistema" && key === "formatoRelatorio" && text === "XLS") return "XLSX";
    if (definition.options?.includes(text)) return text;
    throw settingError(`Valor invalido para ${section}.${key}.`);
  }

  if (definition.kind === "color") {
    if (/^#[0-9a-fA-F]{6}$/.test(text)) return text.toLowerCase();
    throw settingError(`Cor invalida para ${section}.${key}. Use hexadecimal #rrggbb.`);
  }

  if (definition.kind === "number") {
    const parsed = Number.parseInt(text, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 72) {
      throw settingError(`Numero invalido para ${section}.${key}.`);
    }
    return String(parsed);
  }

  if (section === "sistema" && key === "codigoPrefixo") {
    const normalized = text
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8);
    if (!normalized) throw settingError("Prefixo patrimonial nao pode ficar vazio.");
    return normalized;
  }

  if (section === "sistema" && key === "backupHorario") {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) return text;
    throw settingError("Horario de backup invalido. Use HH:mm.");
  }

  if (!text) {
    throw settingError(`Valor obrigatorio para ${section}.${key}.`);
  }

  return text.slice(0, 160);
}

export async function getEffectiveSettings(tenantId: string) {
  const [tenant, stored] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
    prisma.setting.findMany({
      where: { tenantId },
      orderBy: [{ section: "asc" }, { key: "asc" }]
    })
  ]);
  const storedByKey = new Map(stored.map((setting) => [settingIdentity(setting.section, setting.key), setting]));
  const now = new Date();

  return settingCatalog.map((definition) => {
    const saved = storedByKey.get(settingIdentity(definition.section, definition.key));
    if (saved) return saved;
    return {
      id: `virtual:${definition.section}:${definition.key}`,
      tenantId,
      section: definition.section,
      key: definition.key,
      value: defaultValueFor(definition, tenant?.name),
      createdAt: now,
      updatedAt: now
    };
  });
}

export async function getSettingValue(tenantId: string, section: string, key: string) {
  const definition = getDefinition(section, key);
  if (!definition) return undefined;
  const saved = await prisma.setting.findUnique({
    where: { tenantId_section_key: { tenantId, section, key } },
    select: { value: true }
  });
  return saved?.value ?? definition.defaultValue;
}

export async function validatePasswordForTenant(tenantId: string, password: string) {
  const policy = await getSettingValue(tenantId, "seguranca", "politicaSenha");
  const failures: string[] = [];

  if (password.length < 8) failures.push("mínimo de 8 caracteres");
  if (policy === "forte" || policy === "rigorosa") {
    if (!/[A-Z]/.test(password)) failures.push("uma letra maiúscula");
    if (!/[a-z]/.test(password)) failures.push("uma letra minúscula");
    if (!/\d/.test(password)) failures.push("um número");
    if (!/[^A-Za-z0-9]/.test(password)) failures.push("um caractere especial");
  }
  if (policy === "rigorosa") {
    if (password.length < 12) failures.push("mínimo de 12 caracteres");
    if (/\s/.test(password)) failures.push("sem espaços em branco");
  }

  if (failures.length) {
    throw settingError(`Senha fora da política ${policy}: ${failures.join(", ")}.`);
  }
}
