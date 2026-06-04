import { config } from "./config.js";
import { createApp } from "./app.js";
import { createServer } from "node:http";
import { attachRealtime } from "./realtime.js";
import { startBackupScheduler } from "./services/backups.js";

const app = createApp();
const server = createServer(app);
attachRealtime(server);
startBackupScheduler();

server.listen(config.port, () => {
  console.log(`Patrimonio360 API running on http://localhost:${config.port}/api`);
});
