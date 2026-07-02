import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { contactRouter } from "./routes/contact.js";
import { auditRouter } from "./routes/audit.js";
import { assetsRouter } from "./routes/assets.js";
import { authRouter } from "./routes/auth.js";
import { backupsRouter } from "./routes/backups.js";
import { categoriesRouter } from "./routes/categories.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { departmentsRouter } from "./routes/departments.js";
import { emailRouter } from "./routes/email.js";
import { inventoriesRouter } from "./routes/inventories.js";
import { maintenanceRouter } from "./routes/maintenance.js";
import { qrRouter } from "./routes/qr.js";
import { reportsRouter } from "./routes/reports.js";
import { searchRouter } from "./routes/search.js";
import { settingsRouter } from "./routes/settings.js";
import { transfersRouter } from "./routes/transfers.js";
import { usersRouter } from "./routes/users.js";
import { permissionsRouter } from "./routes/permissions.js";
import { errorHandler } from "./middleware/error-handler.js";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: config.webOrigin,
      credentials: true
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "Patrimonio360 API" });
  });

  app.use("/api/contact", contactRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/backups", backupsRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/permissions", permissionsRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/search", searchRouter);
  app.use("/api/departments", departmentsRouter);
  app.use("/api/email", emailRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/assets", assetsRouter);
  app.use("/api/maintenance", maintenanceRouter);
  app.use("/api/transfers", transfersRouter);
  app.use("/api/inventories", inventoriesRouter);
  app.use("/api/qr", qrRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/audit", auditRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Rota nao encontrada." });
  });

  app.use(errorHandler);

  return app;
}
