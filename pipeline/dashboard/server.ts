// The Willowmere dashboard: one small web app for phone and desktop.
//   npm run dashboard            http://localhost:4173
// On the server it's reached privately through Tailscale (see
// docs/DASHBOARD.md); set DASHBOARD_TOKEN in pipeline/.env to also require
// a key (open http://<address>:4173/?token=<key> once per device).
//
// No dependencies: Node's own http server, plain files in ./public, and
// server-sent events so the page updates the moment the pipeline does.

import { timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import { onIdle, pump, resumeQueue } from "../jobs";
import { tick } from "../producer";
import { STATE_DIR } from "../state";
import { handleApi, poster } from "./api";

const PORT = Number(process.env.DASHBOARD_PORT ?? 4173);
const HOST = process.env.DASHBOARD_HOST ?? "127.0.0.1";
const TOKEN = process.env.DASHBOARD_TOKEN ?? readEnvToken();
const PUBLIC = join(__dirname, "public");

function readEnvToken() {
  const f = "pipeline/.env";
  if (!existsSync(f)) return "";
  const m = readFileSync(f, "utf8").match(/^\s*DASHBOARD_TOKEN\s*=\s*(.+)\s*$/m);
  return m ? m[1].replace(/^["']|["']$/g, "") : "";
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
};

const send = (res: ServerResponse, status: number, body: unknown, type = "application/json") => {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : (body as string));
};

const body = (req: IncomingMessage) =>
  new Promise<Record<string, unknown>>((ok) => {
    let s = "";
    req.on("data", (c) => (s += c));
    req.on("end", () => {
      try {
        ok(s ? JSON.parse(s) : {});
      } catch {
        ok({});
      }
    });
  });

// --- access -----------------------------------------------------------------------
const cookieToken = (req: IncomingMessage) => (req.headers.cookie ?? "").match(/(?:^|;\s*)wm=([^;]+)/)?.[1] ?? "";
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const allowed = (req: IncomingMessage, url: URL, res: ServerResponse) => {
  if (!TOKEN) return true;
  const q = url.searchParams.get("token");
  if (q && same(q, TOKEN)) {
    // Remember this device for a year, then drop the key from the address bar.
    res.writeHead(302, { "set-cookie": `wm=${TOKEN}; Max-Age=31536000; Path=/; HttpOnly; SameSite=Strict`, location: url.pathname });
    res.end();
    return false;
  }
  if (same(cookieToken(req), TOKEN)) return true;
  send(res, 401, "<!doctype html><meta name=viewport content='width=device-width'><body style='font:17px -apple-system,system-ui;padding:40px;background:#140d0a;color:#f5e9dc'><h2>Willowmere</h2><p>This dashboard needs its key: open the address with <code>?token=…</code> once.</p>", "text/html; charset=utf-8");
  return false;
};

// --- media ------------------------------------------------------------------------
// Video with byte ranges: iPhones won't play a video served any other way.
const sendVideo = (req: IncomingMessage, res: ServerResponse, file: string) => {
  const size = statSync(file).size;
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (!range) {
    res.writeHead(200, { "content-type": "video/mp4", "content-length": size, "accept-ranges": "bytes" });
    createReadStream(file).pipe(res);
    return;
  }
  const start = range[1] ? Number(range[1]) : size - Number(range[2]);
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  res.writeHead(206, { "content-type": "video/mp4", "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes" });
  createReadStream(file, { start, end }).pipe(res);
};

// What changed since the page last looked: the state files' times.
const fingerprint = () => {
  const files = [
    ...(existsSync(STATE_DIR) ? readdirSync(STATE_DIR).filter((f) => f.endsWith(".json") || f.endsWith(".jsonl")).map((f) => `${STATE_DIR}/${f}`) : []),
    ...(existsSync("pipeline/work") ? readdirSync("pipeline/work").map((d) => `pipeline/work/${d}/status.json`) : []),
    ...(existsSync("out") ? readdirSync("out").filter((f) => f.endsWith(".mp4")).map((f) => `out/${f}`) : []),
    ...(existsSync(`${STATE_DIR}/jobs`) ? readdirSync(`${STATE_DIR}/jobs`).map((f) => `${STATE_DIR}/jobs/${f}`) : []),
    "pipeline/memory/notes.json",
    ...(existsSync("pipeline/history") ? readdirSync("pipeline/history").map((d) => `pipeline/history/${d}/index.json`) : []),
  ];
  return files.map((f) => (existsSync(f) ? `${f}@${statSync(f).mtimeMs}` : "")).join("|");
};

const clients = new Set<ServerResponse>();
let last = fingerprint();
setInterval(() => {
  const now = fingerprint();
  if (now === last) return;
  last = now;
  for (const c of clients) c.write(`data: changed\n\n`);
}, 1500);

// --- routes -------------------------------------------------------------------------
const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (!allowed(req, url, res)) return;
  const p = url.pathname;
  try {
    if (p.startsWith("/api/") && p !== "/api/stream") {
      const input = req.method === "GET" ? {} : await body(req);
      const r = await handleApi(req.method ?? "GET", p, url.searchParams, input);
      if (r) return send(res, r.status, r.body);
    }
    if (p === "/api/stream") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      res.write("retry: 3000\n\n");
      clients.add(res);
      const ping = setInterval(() => res.write(": ping\n\n"), 25_000);
      req.on("close", () => {
        clients.delete(res);
        clearInterval(ping);
      });
      return;
    }
    if (p.startsWith("/media/")) {
      const name = decodeURIComponent(p.slice(7));
      if (!/^[\w.-]+\.mp4$/.test(name) || !existsSync(`out/${name}`)) return send(res, 404, { error: "no such video" });
      return sendVideo(req, res, `out/${name}`);
    }
    if (p.startsWith("/poster/")) {
      const name = decodeURIComponent(p.slice(8));
      const f = /^[\w.-]+\.mp4$/.test(name) && existsSync(`out/${name}`) ? poster(name) : null;
      if (!f) return send(res, 404, { error: "no poster" });
      res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "max-age=60" });
      return createReadStream(f).pipe(res);
    }
    // The app itself.
    const rel = normalize(p === "/" ? "index.html" : p.slice(1));
    const file = join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC) || !existsSync(file) || statSync(file).isDirectory()) return send(res, 200, readFileSync(join(PUBLIC, "index.html"), "utf8"), TYPES[".html"]);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" });
    createReadStream(file).pipe(res);
  } catch (e) {
    send(res, 500, { error: e instanceof Error ? e.message : String(e) });
  }
});

// GitHub's hourly studio is the one that makes episodes (docs/STUDIO.md), so
// by default the laptop dashboard only shows and edits. With
// WILLOWMERE_PRODUCER=laptop (npm run dashboard:laptop) the laptop makes them
// instead: the Producer starts the next step whenever the queue goes quiet,
// and checks again every five minutes. Never run both at once.
const LAPTOP = process.env.WILLOWMERE_PRODUCER === "laptop" || process.argv.includes("--laptop");
if (LAPTOP) {
  onIdle(tick);
  setInterval(() => pump(), 5 * 60_000);
  resumeQueue();
} else process.env.WILLOWMERE_STUDIO = "1"; // queue jobs, don't run them here
server.listen(PORT, HOST, () => {
  console.log(`Willowmere dashboard: http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}${TOKEN ? "  (key required)" : ""}`);
  console.log(LAPTOP ? "Making episodes here, on the laptop (GitHub's studio must be off)." : "Viewing only: GitHub's hourly studio makes the episodes. (npm run dashboard:laptop to make them here instead.)");
  if (HOST !== "127.0.0.1" && !TOKEN) console.log("! Listening beyond this machine without DASHBOARD_TOKEN: only do this on a private network (Tailscale).");
});
