const clientsByUser = new Map();

export function registerClient(userId, ws) {
  const clients = clientsByUser.get(userId) || new Set();
  clients.add(ws);
  clientsByUser.set(userId, clients);
  ws.on("close", () => clients.delete(ws));
}

export function pushAlert(userId, alert) {
  const clients = clientsByUser.get(userId);
  if (!clients) return;
  for (const ws of clients) {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ type: "alert", alert }));
  }
}
