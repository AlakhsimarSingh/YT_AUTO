// The Willowmere dashboard: one small web app for phone and desktop.
//   npm run dashboard            http://localhost:4173
// On the server it's reached privately through Tailscale (see
// docs/DASHBOARD.md); set DASHBOARD_TOKEN in pipeline/.env to also require
// a key (open http://<address>:4173/?token=<key> once per device).
//
// No dependencies: Node's own http server, plain files in ./public, and
// server-sent events so the page updates the moment the pipeline does.

import { spawnSync } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import os from "node:os";
import { extname, join, normalize } from "node:path";
import { config } from "../config";
import { episodeDetail, listEpisodes } from "../episodes";
import { nextSlots, POSTS_PER_WEEK, TIMEZONE } from "../schedule";
import { getActivity, getControl, readEvents, setApproval, setControl, STATE_DIR } from "../state";
import { before, history, listSeasons, pathOf, read, seasonOf, write, type Kind } from "../artifacts";
import { describe, enqueue, jobLog, listJobs, onIdle, pump, resumeQueue } from "../jobs";
import { nextStep, tick } from "../producer";
import { plannedEpisodes } from "../plan";
import { findBook, isFreeEverywhere, newSeasonId, nextBook, SHORTLIST, usedBooks } from "../books";
import { addNote, AGENTS, isAgent, listNotes, removeNote, updateNote, type AgentId, type Scope } from "../memory";
import { probe, typecheck } from "../qa";
import { utimesSync, writeFileSync } from "node:fs";

// Save a document you edited (or a version you put back). A script is
// checked first: if it doesn't compile, the old one stays and you get the
// errors; if it does, it's kept and a full check (voices included) is queued.
const saveDocument = (owner: string, kind: Kind, content: string, why: string) => {
  if (kind !== "script") return { ok: true, rev: write(owner, kind, content, "you", why) };
  const file = pathOf(owner, "script");
  const old = existsSync(file) ? readFileSync(file, "utf8") : null;
  const stamp = old !== null ? statSync(file) : null;
  writeFileSync(file, content.replace(/\r\n/g, "\n"));
  const problems = [...typecheck(file), ...probe(owner)];
  // Put the old one back exactly, timestamp too: the dashboard reads it to
  // tell whether the video is behind the script.
  if (old !== null) {
    writeFileSync(file, old);
    utimesSync(file, stamp!.atime, stamp!.mtime);
  }
  if (problems.length) return { ok: false, problems };
  const rev = write(owner, "script", content, "you", why);
  return { ok: true, rev, job: rev ? enqueue({ kind: "check", owner }) : null };
};

const PORT = Number(process.env.DASHBOARD_PORT ?? 4173);
const HOST = process.env.DASHBOARD_HOST ?? "127.0.0.1";
const TOKEN = process.env.DASHBOARD_TOKEN ?? readEnvToken();
const PUBLIC = join(__dirname, "public");
const POSTERS = `${STATE_DIR}/posters`;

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

// A still with no caption over it (see list-episodes.ts), made once per render.
const poster = (video: string) => {
  mkdirSync(POSTERS, { recursive: true });
  const card = listEpisodes().find((e) => e.video === video);
  const at = card?.posterAt ?? (card?.seconds ?? 30) / 3;
  const out = `${POSTERS}/${video.replace(/\.mp4$/, "")}-${at}.jpg`;
  const src = `out/${video}`;
  if (!existsSync(out) || statSync(out).mtimeMs < statSync(src).mtimeMs) {
    spawnSync("npx", ["remotion", "ffmpeg", "-y", "-loglevel", "error", "-ss", String(at), "-i", src, "-frames:v", "1", "-vf", "scale=540:-2", "-q:v", "4", out], { shell: true });
  }
  return existsSync(out) ? out : null;
};

// --- the overview -------------------------------------------------------------------
const quota = () => {
  const f = `${STATE_DIR}/quota.json`;
  const q = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Record<string, { day: string; used: number }>) : {};
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
  // Next midnight Pacific, when the free budgets refresh.
  const now = Date.now();
  let reset = now + 60_000;
  while (new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(reset)) === today) reset += 60_000;
  return (["smart", "bulk"] as const).map((tier) => ({
    tier,
    model: config.tiers[tier].model,
    used: q[tier]?.day === today ? q[tier].used : 0,
    limit: config.tiers[tier].perDay,
    resetsAt: new Date(reset).toISOString(),
  }));
};

const overview = () => {
  const episodes = listEpisodes();
  const count = (stage: string) => episodes.filter((e) => e.stage === stage).length;
  const bench = existsSync(`${STATE_DIR}/bench.json`) ? JSON.parse(readFileSync(`${STATE_DIR}/bench.json`, "utf8")) : null;
  return {
    control: getControl(),
    activity: getActivity(),
    quota: quota(),
    schedule: { timezone: TIMEZONE, perWeek: POSTS_PER_WEEK, next: nextSlots(6).map((d) => d.toISOString()) },
    counts: { inProgress: count("writing") + count("written") + count("directing") + count("voicing"), needsHelp: count("failed") + count("blocked"), ready: count("approved") + count("rendered") + count("ready"), posted: count("posted") },
    buffer: episodes.filter((e) => e.stage === "approved" || e.stage === "scheduled").length,
    connections: { llm: Boolean(config.apiKey), youtube: false, instagram: false },
    producer: (() => {
      const s = nextStep();
      return "job" in s ? { next: s.why } : { stop: s.stop, episode: s.episode ?? null };
    })(),
    banked: episodes.filter((e) => e.video && e.stage !== "rejected" && e.stage !== "posted").length,
    machine: { name: os.hostname(), cores: os.cpus().length, memoryGb: Math.round(os.totalmem() / 2 ** 30), load: os.loadavg()[0], uptimeH: Math.round(os.uptime() / 3600), bench },
  };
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
    if (p === "/api/overview") return send(res, 200, overview());
    if (p === "/api/episodes") return send(res, 200, listEpisodes());
    if (p.startsWith("/api/episodes/") && req.method === "GET") {
      const d = episodeDetail(decodeURIComponent(p.split("/")[3]));
      return d ? send(res, 200, d) : send(res, 404, { error: "no such episode" });
    }
    if (p.match(/^\/api\/episodes\/[^/]+\/(approve|reject)$/) && req.method === "POST") {
      const [, , , id, action] = p.split("/");
      const b = await body(req);
      setApproval(decodeURIComponent(id), action === "approve" ? "approved" : "rejected", "you", typeof b.note === "string" ? b.note : undefined);
      return send(res, 200, { ok: true });
    }
    if (p === "/api/control" && req.method === "POST") {
      const b = await body(req);
      const patch: { paused?: boolean; autoApprove?: boolean; producing?: boolean; buffer?: number; nextBook?: number | null } = {};
      if (typeof b.paused === "boolean") patch.paused = b.paused;
      if (typeof b.autoApprove === "boolean") patch.autoApprove = b.autoApprove;
      if (typeof b.producing === "boolean") patch.producing = b.producing;
      if (typeof b.buffer === "number" && b.buffer >= 1 && b.buffer <= 30) patch.buffer = Math.round(b.buffer);
      if (b.nextBook === null || (typeof b.nextBook === "number" && findBook(b.nextBook))) patch.nextBook = b.nextBook as number | null;
      const next = setControl(patch);
      if (patch.paused === false || patch.producing === true || patch.buffer !== undefined) pump(); // start any queued work, or the next step
      return send(res, 200, next);
    }
    // --- seasons, documents, agents, memory, history, jobs ---------------------------
    if (p === "/api/seasons") return send(res, 200, listSeasons());
    if (p.startsWith("/api/seasons/")) {
      const id = decodeURIComponent(p.split("/")[3]);
      const s = listSeasons().find((x) => x.id === id);
      if (!s) return send(res, 404, { error: "no such season" });
      const cards = listEpisodes();
      return send(res, 200, {
        ...s,
        plan: read(id, "plan"),
        episodeCards: s.episodes.map((e) => cards.find((c) => c.id === e)).filter(Boolean),
        // Every episode in the plan, made or not, with where it's up to.
        planned: plannedEpisodes(s).map((p) => {
          const c = cards.find((x) => x.id === p.id);
          return { id: p.id, n: p.n, title: p.title, situation: p.row["The situation"] ?? "", stage: c?.stage ?? "planned", video: c?.video ?? null, problems: c?.problems ?? [], exists: Boolean(c) };
        }),
        source: s.source ?? null,
        digest: existsSync(`seasons/${id}/digest.md`),
        notes: listNotes().filter((n) => n.scope.kind === "season" && n.scope.id === id),
        history: history(id).slice().reverse(),
        jobs: listJobs().filter((j) => j.owner === id).slice(-6).reverse().map((j) => ({ ...j, label: describe(j) })),
      });
    }
    if (p === "/api/document" && req.method === "PUT") {
      const b = await body(req);
      const owner = String(b.owner ?? "");
      const kind = b.kind as Kind;
      if (!owner || !["plan", "screenplay", "script"].includes(kind) || typeof b.content !== "string") return send(res, 400, { error: "owner, kind and content are needed" });
      return send(res, 200, saveDocument(owner, kind, b.content, typeof b.why === "string" && b.why.trim() ? b.why : "Edited by hand"));
    }
    if (p === "/api/rewrite" && req.method === "POST") {
      const b = await body(req);
      const owner = String(b.owner ?? "");
      const target = b.target as "screenplay" | "script" | "plan";
      const instruction = String(b.instruction ?? "").trim();
      if (!owner || !["screenplay", "script", "plan"].includes(target) || !instruction) return send(res, 400, { error: "owner, target and an instruction are needed" });
      const agent: AgentId = target === "plan" ? "showrunner" : target === "screenplay" ? "writer" : "director";
      // Remember it, as wide as you chose: this episode, the season, or always.
      const remember = String(b.remember ?? "once");
      const season = target === "plan" ? owner : seasonOf(owner)?.id;
      const note =
        remember === "agent"
          ? addNote(agent, { kind: "agent" }, instruction)
          : remember === "season" && season
            ? addNote(agent, { kind: "season", id: season }, instruction)
            : remember === "episode" && target !== "plan"
              ? addNote(agent, { kind: "episode", id: owner }, instruction)
              : null;
      return send(res, 200, { job: enqueue({ kind: "rewrite", target, owner, instruction }), note });
    }
    if (p === "/api/jobs" && req.method === "POST") {
      const b = await body(req);
      if (b.kind === "season") {
        const book = typeof b.book === "number" ? findBook(b.book) : nextBook();
        if (!book || !isFreeEverywhere(book)) return send(res, 400, { error: "That book isn't on the shortlist" });
        return send(res, 200, enqueue({ kind: "season", owner: newSeasonId(book), book: book.gutenberg }));
      }
      const kind = b.kind as "redirect" | "check" | "render" | "write" | "direct";
      if (!["redirect", "check", "render", "write", "direct"].includes(kind) || typeof b.owner !== "string") return send(res, 400, { error: "kind and owner are needed" });
      return send(res, 200, enqueue({ kind, owner: b.owner }));
    }
    if (p === "/api/books") {
      const used = usedBooks();
      return send(res, 200, SHORTLIST.filter((x) => isFreeEverywhere(x)).map((x) => ({ ...x, used: used.has(x.gutenberg) })));
    }
    if (p === "/api/jobs") return send(res, 200, listJobs().slice(-30).reverse().map((j) => ({ ...j, label: describe(j) })));
    if (p.match(/^\/api\/jobs\/[^/]+\/log$/)) return send(res, 200, { log: jobLog(decodeURIComponent(p.split("/")[3])) });
    if (p === "/api/agents") return send(res, 200, Object.entries(AGENTS).map(([id, a]) => ({ id, ...a, notes: listNotes().filter((n) => n.agent === id) })));
    if (p === "/api/notes" && req.method === "POST") {
      const b = await body(req);
      if (!isAgent(b.agent) || typeof b.text !== "string" || !b.text.trim()) return send(res, 400, { error: "agent and text are needed" });
      const sc = b.scope as Scope | undefined;
      const scope: Scope = sc && (sc.kind === "episode" || sc.kind === "season") && typeof sc.id === "string" ? sc : { kind: "agent" };
      return send(res, 200, addNote(b.agent, scope, b.text));
    }
    if (p.startsWith("/api/notes/")) {
      const id = decodeURIComponent(p.split("/")[3]);
      if (req.method === "DELETE") {
        removeNote(id);
        return send(res, 200, { ok: true });
      }
      if (req.method === "PATCH") {
        const b = await body(req);
        const patch: { text?: string; active?: boolean } = {};
        if (typeof b.text === "string" && b.text.trim()) patch.text = b.text.trim();
        if (typeof b.active === "boolean") patch.active = b.active;
        const n = updateNote(id, patch);
        return n ? send(res, 200, n) : send(res, 404, { error: "no such note" });
      }
    }
    if (p.match(/^\/api\/history\/[^/]+\/\d+$/)) {
      const [, , , owner, n] = p.split("/");
      const v = before(decodeURIComponent(owner), Number(n));
      return v ? send(res, 200, v) : send(res, 404, { error: "no such version" });
    }
    if (p.match(/^\/api\/history\/[^/]+\/\d+\/restore$/) && req.method === "POST") {
      const [, , , owner, n] = p.split("/");
      const v = before(decodeURIComponent(owner), Number(n));
      if (!v) return send(res, 404, { error: "no such version" });
      return send(res, 200, saveDocument(decodeURIComponent(owner), v.rev.kind, v.content, `Put back the version from before change ${n}`));
    }

    if (p === "/api/events") return send(res, 200, readEvents(Number(url.searchParams.get("limit") ?? 200)).reverse());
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

// The Producer starts the next step whenever the queue goes quiet, and
// checks again every five minutes (after a quota wait, a new day, a change).
onIdle(tick);
setInterval(() => pump(), 5 * 60_000);
resumeQueue();
server.listen(PORT, HOST, () => {
  console.log(`Willowmere dashboard: http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}${TOKEN ? "  (key required)" : ""}`);
  if (HOST !== "127.0.0.1" && !TOKEN) console.log("! Listening beyond this machine without DASHBOARD_TOKEN: only do this on a private network (Tailscale).");
});
