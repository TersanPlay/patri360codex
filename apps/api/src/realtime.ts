import type { IncomingMessage, Server } from "node:http";
import jwt from "jsonwebtoken";
import { WebSocketServer } from "ws";
import { config, type Role } from "./config.js";
import { getDashboardSnapshot } from "./services/dashboard.js";

type SessionPayload = {
  sub: string;
  tenantId: string;
  role: Role;
  email: string;
  name: string;
};

function cookieValue(req: IncomingMessage, name: string) {
  const cookies = req.headers.cookie?.split(";").map((item) => item.trim()) ?? [];
  const match = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export function attachRealtime(server: Server) {
  const wss = new WebSocketServer({ server, path: "/ws/dashboard" });

  wss.on("connection", (socket, req) => {
    const token = cookieValue(req, config.cookieName);
    if (!token) {
      socket.close(1008, "Sessao obrigatoria.");
      return;
    }

    let payload: SessionPayload;
    try {
      payload = jwt.verify(token, config.jwtSecret) as SessionPayload;
    } catch {
      socket.close(1008, "Sessao invalida.");
      return;
    }

    const sendSnapshot = async () => {
      if (socket.readyState !== socket.OPEN) return;
      const dashboard = await getDashboardSnapshot(payload.tenantId);
      socket.send(JSON.stringify({ type: "dashboard", dashboard, at: new Date().toISOString() }));
    };

    void sendSnapshot();
    const interval = setInterval(() => void sendSnapshot(), 5000);
    socket.on("close", () => clearInterval(interval));
  });
}
