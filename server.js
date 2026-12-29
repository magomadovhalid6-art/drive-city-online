const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const app = express();
const path = require("path");
// Раздаём основной клиент, не открывая исходники сервера и node_modules.
for(const dir of ["city","vendor"]) app.use("/"+dir,express.static(path.join(__dirname,dir)));
for(const file of ["index.html","style.css","game.js","priora-city.glb","priora-v3.glb"]) {
  app.get("/"+file,(_req,res)=>res.sendFile(path.join(__dirname,file)));
}
app.get("/",(_req,res)=>res.sendFile(path.join(__dirname,"index.html")));
app.get("/health", (_req, res) => res.json({ ok: true, players: clients.size }));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const clients = new Map();

function broadcast() {
  const snapshot = [];
  for (const [id, p] of clients) snapshot.push({ id, ...p.state });
  const packet = JSON.stringify({ type: "world", players: snapshot });
  for (const ws of clients.keys()) {
    if (ws.readyState === WebSocket.OPEN) ws.send(packet);
  }
}

wss.on("connection", (ws) => {
  const id = crypto.randomUUID();
  const color = ["#e84b4b", "#4b8fe8", "#e8b84b", "#55bd83", "#a77be8"][Math.floor(Math.random() * 5)];
  clients.set(ws, { state: { x: 0, y: 0, z: 0, rot: 0, color, name: "Driver" } });
  ws.send(JSON.stringify({ type: "welcome", id, color }));
  broadcast();

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      const player = clients.get(ws);
      if (!player) return;
      if (msg.type === "state") {
        const s = msg.state || {};
        // Validate and clamp client-supplied state before relaying it.
        player.state = {
          x: Number.isFinite(s.x) ? Math.max(-500, Math.min(500, s.x)) : 0,
          y: 0,
          z: Number.isFinite(s.z) ? Math.max(-500, Math.min(500, s.z)) : 0,
          rot: Number.isFinite(s.rot) ? s.rot : 0,
          color: player.state.color,
          name: typeof s.name === "string" ? s.name.slice(0, 18) : "Driver"
        };
      }
    } catch {}
  });

  ws.on("close", () => {
    clients.delete(ws);
    broadcast();
  });
});

setInterval(broadcast, 50);
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Drive City Online running at http://localhost:${PORT}`);
});
