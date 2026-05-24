import { config } from "./config.js";
import { createApp } from "./app.js";
import { createServer } from "node:http";
import { attachRealtime } from "./realtime.js";

const app = createApp();
const server = createServer(app);
attachRealtime(server);

server.listen(config.port, () => {
  console.log(`Patrimonio360 API running on http://localhost:${config.port}/api`);
});
