import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { WebSocketServer, type WebSocket } from "ws";
import { RoomManager, type Connection } from "./rooms";
import type { ClientMessage } from "../src/online/protocol";

const PORT = Number(process.env.PORT ?? 8787);
const DIST = resolve(process.cwd(), "dist");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
  ".webp": "image/webp", ".woff2": "font/woff2", ".woff": "font/woff", ".mp4": "video/mp4",
};

const manager = new RoomManager();

const server = createServer((request, response) => {
  const path = decodeURIComponent((request.url ?? "/").split("?")[0]);
  if (path === "/health") { response.writeHead(200, { "content-type": "text/plain" }); response.end("ok"); return; }
  let file = join(DIST, normalize(path));
  if (!file.startsWith(DIST)) { response.writeHead(403); response.end(); return; }
  if (!existsSync(file) || !statSync(file).isFile()) {
    // A missing script or image must be a real 404. Answering with index.html leaves the browser with a black screen.
    if (extname(path) && extname(path) !== ".html") { response.writeHead(404, { "cache-control": "no-store" }); response.end(); return; }
    file = join(DIST, "index.html");
  }
  if (!existsSync(file)) { response.writeHead(404); response.end("Build the client first: npm run build"); return; }
  const cacheable = file.includes(`${join(DIST, "assets")}`);
  response.writeHead(200, {
    "content-type": MIME[extname(file)] ?? "application/octet-stream",
    "cache-control": cacheable ? "public, max-age=31536000, immutable" : "no-cache",
    "x-content-type-options": "nosniff",
  });
  response.end(readFileSync(file));
});

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 1024 });
const alive = new WeakSet<WebSocket>();

wss.on("connection", (socket) => {
  alive.add(socket);
  socket.on("pong", () => alive.add(socket));
  const conn: Connection = { name: "Player", send: (message) => { if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message)); } };
  let budget = 20;
  const refill = setInterval(() => { budget = 20; }, 5000);
  socket.on("message", (raw) => {
    if (--budget < 0) return;
    try { manager.handle(conn, JSON.parse(raw.toString()) as ClientMessage); }
    catch { conn.send({ t: "error", message: "Malformed request." }); }
  });
  socket.on("close", () => { clearInterval(refill); manager.disconnect(conn); });
  socket.on("error", () => socket.terminate());
});

setInterval(() => {
  manager.sweep();
  for (const socket of wss.clients) {
    if (!alive.has(socket)) { socket.terminate(); continue; }
    alive.delete(socket);
    socket.ping();
  }
}, 25_000).unref();

server.listen(PORT, "0.0.0.0", () => console.log(`Alien Arena server listening on :${PORT}`));
