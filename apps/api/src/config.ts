export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "patri360-local-dev-secret-change-before-production",
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  cookieName: "patri360_session"
};

export const roles = {
  admin: "ADMIN",
  gestor: "GESTOR",
  usuario: "USUARIO"
} as const;

export type Role = (typeof roles)[keyof typeof roles];
