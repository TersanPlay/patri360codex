import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = typeof error?.status === "number" ? error.status : 500;
  const message = error?.message ?? "Erro interno do servidor.";

  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({ error: message });
};
