# DRIVE CITY ONLINE — multiplayer server

This repository contains the WebSocket room server for the browser game.

## Deploy once using a Cloudflare account

1. Create a Cloudflare account and open Workers & Pages.
2. Install Wrangler on a computer or use the Cloudflare dashboard editor.
3. Deploy `server/worker.js` with `server/wrangler.toml`.
4. The Worker requires the Durable Object binding `CITY_ROOMS` and the SQLite migration declared in wrangler.toml.
5. Check `https://YOUR-WORKER.workers.dev/health`. It must return JSON with status `ok`.
6. The game client must then be configured with `wss://YOUR-WORKER.workers.dev/ws?room=public`.

## Important

GitHub Pages only hosts static files. It cannot run this Worker or host authoritative multiplayer sessions. The Worker code is prepared here, but it is NOT live until deployed to a Cloudflare account. A Cloudflare account owner must authorize deployment; this repository cannot create an account or accept service terms on their behalf.
