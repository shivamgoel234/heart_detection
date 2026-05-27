import jwt from "jsonwebtoken";
import { config } from "../../config/index.js";
import { findUserById } from "../../services/auth.service.js";
import { completeScanSession, createScanSession, ingestScanSamples } from "../../services/scan.service.js";
import { registerClient } from "./alert.handler.js";

export function authenticateWs(request) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const token = url.searchParams.get("token");
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    return findUserById(payload.sub);
  } catch {
    return null;
  }
}

export function attachScanHandler(ws, user) {
  registerClient(user.id, ws);
  ws.send(JSON.stringify({ type: "ready" }));
  ws.on("message", payload => {
    try {
      const message = JSON.parse(payload.toString());
      if (message.type === "start_scan") {
        const session = createScanSession(user.id, message.scanType || "heart");
        ws.send(JSON.stringify({ type: "scan_started", session }));
      }
      if (message.type === "samples") {
        const session = ingestScanSamples(user.id, message.sessionId, message.samples || []);
        ws.send(JSON.stringify({ type: "scan_progress", session }));
      }
      if (message.type === "complete_scan") {
        const result = completeScanSession(user.id, message.sessionId);
        ws.send(JSON.stringify({ type: "scan_completed", ...result }));
      }
    } catch (error) {
      ws.send(JSON.stringify({ type: "error", message: error.message }));
    }
  });
}
