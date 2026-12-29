export class CityRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.clients = new Set();
    this.players = new Map();
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/ws") return new Response("DRIVE CITY ONLINE room", { status: 200 });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket required", { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const id = crypto.randomUUID();
    this.clients.add(server);
    this.players.set(id, { id, name: "Водитель", x: 0, z: 0, heading: 0, car: "priora" });
    server.send(JSON.stringify({ type: "welcome", id, players: [...this.players.values()] }));
    this.broadcast({ type: "player_join", player: this.players.get(id) }, server);
    server.addEventListener("message", event => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (msg.type === "state") {
        const old = this.players.get(id);
        if (!old) return;
        const p = {
          id,
          name: String(msg.name || old.name).slice(0, 18),
          car: String(msg.car || old.car).slice(0, 24),
          x: Number(msg.x) || 0,
          z: Number(msg.z) || 0,
          heading: Number(msg.heading) || 0,
          speed: Math.max(-80, Math.min(250, Number(msg.speed) || 0))
        };
        this.players.set(id, p);
        this.broadcast({ type: "player_state", player: p }, server);
      } else if (msg.type === "chat") {
        this.broadcast({ type: "chat", id, name: this.players.get(id)?.name || "Водитель", text: String(msg.text || "").slice(0, 180) });
      } else if (msg.type === "ping") {
        try { server.send(JSON.stringify({ type: "pong", at: Date.now() })); } catch {}
      }
    });
    const close = () => {
      this.clients.delete(server);
      this.players.delete(id);
      this.broadcast({ type: "player_leave", id });
    };
    server.addEventListener("close", close);
    server.addEventListener("error", close);
    return new Response(null, { status: 101, webSocket: client });
  }
  broadcast(data, except = null) {
    const payload = JSON.stringify({ ...data, count: this.clients.size });
    for (const ws of this.clients) {
      if (ws === except) continue;
      try { ws.send(payload); } catch { this.clients.delete(ws); }
    }
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return Response.json({ service: "DRIVE CITY ONLINE", status: "ok", multiplayer: "websocket" });
    if (url.pathname !== "/ws") return new Response("DRIVE CITY ONLINE server. Use /health or /ws");
    const roomName = (url.searchParams.get("room") || "public").slice(0, 32);
    const room = env.CITY_ROOMS.idFromName(roomName);
    return env.CITY_ROOMS.get(room).fetch(request);
  }
};
