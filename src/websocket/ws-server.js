import { WebSocketServer } from "ws";
import { authenticateWs, attachScanHandler } from "./handlers/scan.handler.js";

export function createWsServer(server) {
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (ws, request) => {
    const user = authenticateWs(request);
    if (!user) {
      ws.close(1008, "Unauthorized");
      return;
    }
    attachScanHandler(ws, user);
  });
  return wss;
}
