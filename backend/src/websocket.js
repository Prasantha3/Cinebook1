const { WebSocketServer, WebSocket } = require("ws");
const jwt = require("jsonwebtoken");

let wss = null;

function initWebSocket(server) {
  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (socket, req) => {
    const token = new URL(req.url, "http://localhost").searchParams.get("token");
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      socket.close(4401, "Invalid or missing token");
      return;
    }
    socket.send(JSON.stringify({ event: "connected" }));
  });
  return wss;
}

function broadcast(event, data) {
  if (!wss) return 0;
  const message = JSON.stringify({ event, data });
  let sent = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
      sent++;
    }
  });
  return sent;
}

module.exports = { initWebSocket, broadcast };