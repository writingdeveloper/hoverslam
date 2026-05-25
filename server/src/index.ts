import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { monitor } from "@colyseus/monitor";
import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { statSync } from "node:fs";
import { ROOM_NAME } from "@hoverslam/shared";
import { BoosterCatchRoom } from "./rooms/BoosterCatchRoom.js";

const PORT = Number(process.env.PORT) || 2567;

const app = express();
app.use(express.json());

// Health check (also used by NPM upstream availability check)
app.get("/healthz", (_req, res) => {
  res.send("ok");
});

// Colyseus debug monitor (no auth — use only on trusted network)
app.use("/colyseus", monitor());

// ── Optionally serve the built SPA from the same origin ────────────
// Set CLIENT_DIST to point at client/dist, OR rely on default sibling path.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const candidatePaths = [
  process.env.CLIENT_DIST,
  path.resolve(__dirname, "../../client-dist"),
  path.resolve(__dirname, "../../client/dist"),
].filter(Boolean) as string[];

let clientDistPath: string | null = null;
for (const p of candidatePaths) {
  try {
    statSync(p);
    clientDistPath = p;
    break;
  } catch {
    /* try next */
  }
}

if (clientDistPath) {
  console.log(`Serving SPA from ${clientDistPath}`);
  app.use(express.static(clientDistPath));
  // SPA fallback — don't catch /colyseus or /healthz
  app.get(/^\/(?!colyseus|healthz).*$/, (_req, res) => {
    res.sendFile(path.join(clientDistPath!, "index.html"));
  });
} else {
  console.log("CLIENT_DIST not found — running in server-only mode");
  app.get("/", (_req, res) => res.send("Hoverslam Server - OK"));
}

const httpServer = createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define(ROOM_NAME, BoosterCatchRoom);

gameServer.listen(PORT).then(() => {
  console.log(`Hoverslam server listening on port ${PORT}`);
  console.log(`Monitor: http://localhost:${PORT}/colyseus`);
});
