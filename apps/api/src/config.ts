import { loadLocalEnv } from "./env.js";

loadLocalEnv();

const isTest = process.env.NODE_ENV === "test";
const jwtSecret = process.env.JWT_SECRET;
const unsafeSecretFragments = ["<", ">", "change-me", "dev-only", "gere-um", "placeholder", "patri360-local"];

if (!jwtSecret && !isTest) {
  throw new Error("JWT_SECRET e obrigatorio. Configure apps/api/.env antes de iniciar a API.");
}

if (jwtSecret && jwtSecret.length < 32 && !isTest) {
  throw new Error("JWT_SECRET deve ter pelo menos 32 caracteres.");
}

if (jwtSecret && !isTest && unsafeSecretFragments.some((fragment) => jwtSecret.toLowerCase().includes(fragment))) {
  throw new Error("JWT_SECRET parece placeholder. Gere um segredo real antes de iniciar a API.");
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: jwtSecret ?? "patri360-test-only-secret-with-32-chars",
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  cookieName: "patri360_session",
  email: {
    enabled: process.env.EMAIL_ENABLED === "true",
    defaultProfile: process.env.EMAIL_DEFAULT_PROFILE ?? "institutional",
    fromName: process.env.EMAIL_FROM_NAME ?? "Patrimonio360",
    baseUrl: process.env.EMAIL_BASE_URL ?? process.env.WEB_ORIGIN ?? "http://localhost:5174",
    contactTo: process.env.EMAIL_CONTACT_TO,
    graph: {
      tenantId: process.env.EMAIL_GRAPH_TENANT_ID,
      clientId: process.env.EMAIL_GRAPH_CLIENT_ID,
      clientSecret: process.env.EMAIL_GRAPH_CLIENT_SECRET,
      from: process.env.EMAIL_GRAPH_FROM
    },
    smtp: {
      host: process.env.EMAIL_SMTP_HOST,
      port: Number(process.env.EMAIL_SMTP_PORT ?? 587),
      user: process.env.EMAIL_SMTP_USER,
      password: process.env.EMAIL_SMTP_PASSWORD,
      from: process.env.EMAIL_SMTP_FROM,
      authMode: process.env.EMAIL_SMTP_AUTH_MODE ?? "password"
    }
  }
};

export const roles = {
  admin: "ADMIN",
  gestor: "GESTOR",
  usuario: "USUARIO"
} as const;

export type Role = (typeof roles)[keyof typeof roles];
