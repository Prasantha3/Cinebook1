require("dotenv").config();
const http = require("http");
const app = require("./app");
const connectDB = require("./db");
const { initWebSocket } = require("./websocket");

const PORT = process.env.PORT || 5001;

async function start() {
  await connectDB();
  const server = http.createServer(app);
  initWebSocket(server);
  server.listen(PORT, () => {
    console.log(`CineBook backend listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});