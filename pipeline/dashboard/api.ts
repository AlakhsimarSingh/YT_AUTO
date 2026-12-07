// Everything the dashboard can ask for or do, as one function: the web
// server (server.ts) calls it for /api/*, and so does the GitHub studio
// (pipeline/studio.ts), which runs the same actions from a phone with no
// server at all. Pure: no HTTP here.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import { config } from "../config";
import { episodeDetail, listEpisodes } from "../episodes";
import { nextSlots, POSTS_PER_WEEK, TIMEZONE } from "../schedule";
import { getActivity, getControl, readEvents, setApproval, setControl, STATE_DIR } from "../state";
import { before, history, listSeasons, pathOf, read, seasonOf, write, type Kind } from "../artifacts";
import { describe, enqueue, jobLog, listJobs, pump } from "../jobs";
import { nextStep } from "../producer";
import { plannedEpisodes } from "../plan";
import { findBook, isFreeEverywhere, newSeasonId, nextBook, SHORTLIST, usedBooks } from "../books";
import { addNote, AGENTS, isAgent, listNotes, removeNote, updateNote, type AgentId, type Scope } from "../memory";
import { probe, typecheck } from "../qa";

// Save a document you edited (or a version you put back). A script is
// checked first: if it doesn't compile, the old one stays and you get the
// errors; if it does, it's kept and a full check (voices included) is queued.
export const saveDocument = (owner: string, kind: Kind, content: string, why: string) => {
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


const POSTERS = `${STATE_DIR}/posters`;

// A still with no caption over it (see list-episodes.ts), made once per render.
export const poster = (video: string) => {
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

export const overview = () => {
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

export type Reply = { status: number; body: unknown };
const reply = (status: number, body: unknown): Reply => ({ status, body });

// One API call. null: not an API route (the caller serves it some other way).
export const handleApi = async (method: string, p: string, query: URLSearchParams, input: Record<string, unknown> = {}): Promise<Reply | null> => {
    if (p === "/api/overview") return reply(200, overview());
    if (p === "/api/episodes") return reply(200, listEpisodes());
    if (p.startsWith("/api/episodes/") && method === "GET") {
      const d = episodeDetail(decodeURIComponent(p.split("/")[3]));
      return d ? reply(200, d) : reply(404, { error: "no such episode" });
    }
    if (p.match(/^\/api\/episodes\/[^/]+\/(approve|reject)$/) && method === "POST") {
      const [, , , id, action] = p.split("/");
      const b = input;
      setApproval(decodeURIComponent(id), action === "approve" ? "approved" : "rejected", "you", typeof b.note === "string" ? b.note : undefined);
      return reply(200, { ok: true });
    }
    if (p === "/api/control" && method === "POST") {
      const b = input;
      const patch: { paused?: boolean; autoApprove?: boolean; producing?: boolean; buffer?: number; nextBook?: number | null } = {};
      if (typeof b.paused === "boolean") patch.paused = b.paused;
      if (typeof b.autoApprove === "boolean") patch.autoApprove = b.autoApprove;
      if (typeof b.producing === "boolean") patch.producing = b.producing;
      if (typeof b.buffer === "number" && b.buffer >= 1 && b.buffer <= 30) patch.buffer = Math.round(b.buffer);
      if (b.nextBook === null || (typeof b.nextBook === "number" && findBook(b.nextBook))) patch.nextBook = b.nextBook as number | null;
      const next = setControl(patch);
      if (patch.paused === false || patch.producing === true || patch.buffer !== undefined) pump(); // start any queued work, or the next step
      return reply(200, next);
    }
    // --- seasons, documents, agents, memory, history, jobs ---------------------------
    if (p === "/api/seasons") return reply(200, listSeasons());
    if (p.startsWith("/api/seasons/")) {
      const id = decodeURIComponent(p.split("/")[3]);
      const s = listSeasons().find((x) => x.id === id);
      if (!s) return reply(404, { error: "no such season" });
      const cards = listEpisodes();
      return reply(200, {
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
    if (p === "/api/document" && method === "PUT") {
      const b = input;
      const owner = String(b.owner ?? "");
      const kind = b.kind as Kind;
      if (!owner || !["plan", "screenplay", "script"].includes(kind) || typeof b.content !== "string") return reply(400, { error: "owner, kind and content are needed" });
      return reply(200, saveDocument(owner, kind, b.content, typeof b.why === "string" && b.why.trim() ? b.why : "Edited by hand"));
    }
    if (p === "/api/rewrite" && method === "POST") {
      const b = input;
      const owner = String(b.owner ?? "");
      const target = b.target as "screenplay" | "script" | "plan";
      const instruction = String(b.instruction ?? "").trim();
      if (!owner || !["screenplay", "script", "plan"].includes(target) || !instruction) return reply(400, { error: "owner, target and an instruction are needed" });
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
      return reply(200, { job: enqueue({ kind: "rewrite", target, owner, instruction }), note });
    }
    if (p === "/api/jobs" && method === "POST") {
      const b = input;
      if (b.kind === "season") {
        const book = typeof b.book === "number" ? findBook(b.book) : nextBook();
        if (!book || !isFreeEverywhere(book)) return reply(400, { error: "That book isn't on the shortlist" });
        return reply(200, enqueue({ kind: "season", owner: newSeasonId(book), book: book.gutenberg }));
      }
      const kind = b.kind as "redirect" | "check" | "render" | "write" | "direct";
      if (!["redirect", "check", "render", "write", "direct"].includes(kind) || typeof b.owner !== "string") return reply(400, { error: "kind and owner are needed" });
      return reply(200, enqueue({ kind, owner: b.owner }));
    }
    if (p === "/api/books") {
      const used = usedBooks();
      return reply(200, SHORTLIST.filter((x) => isFreeEverywhere(x)).map((x) => ({ ...x, used: used.has(x.gutenberg) })));
    }
    if (p === "/api/jobs") return reply(200, listJobs().slice(-30).reverse().map((j) => ({ ...j, label: describe(j) })));
    if (p.match(/^\/api\/jobs\/[^/]+\/log$/)) return reply(200, { log: jobLog(decodeURIComponent(p.split("/")[3])) });
    if (p === "/api/agents") return reply(200, Object.entries(AGENTS).map(([id, a]) => ({ id, ...a, notes: listNotes().filter((n) => n.agent === id) })));
    if (p === "/api/notes" && method === "POST") {
      const b = input;
      if (!isAgent(b.agent) || typeof b.text !== "string" || !b.text.trim()) return reply(400, { error: "agent and text are needed" });
      const sc = b.scope as Scope | undefined;
      const scope: Scope = sc && (sc.kind === "episode" || sc.kind === "season") && typeof sc.id === "string" ? sc : { kind: "agent" };
      return reply(200, addNote(b.agent, scope, b.text));
    }
    if (p.startsWith("/api/notes/")) {
      const id = decodeURIComponent(p.split("/")[3]);
      if (method === "DELETE") {
        removeNote(id);
        return reply(200, { ok: true });
      }
      if (method === "PATCH") {
        const b = input;
        const patch: { text?: string; active?: boolean } = {};
        if (typeof b.text === "string" && b.text.trim()) patch.text = b.text.trim();
        if (typeof b.active === "boolean") patch.active = b.active;
        const n = updateNote(id, patch);
        return n ? reply(200, n) : reply(404, { error: "no such note" });
      }
    }
    if (p.match(/^\/api\/history\/[^/]+\/\d+$/)) {
      const [, , , owner, n] = p.split("/");
      const v = before(decodeURIComponent(owner), Number(n));
      return v ? reply(200, v) : reply(404, { error: "no such version" });
    }
    if (p.match(/^\/api\/history\/[^/]+\/\d+\/restore$/) && method === "POST") {
      const [, , , owner, n] = p.split("/");
      const v = before(decodeURIComponent(owner), Number(n));
      if (!v) return reply(404, { error: "no such version" });
      return reply(200, saveDocument(decodeURIComponent(owner), v.rev.kind, v.content, `Put back the version from before change ${n}`));
    }

    if (p === "/api/events") return reply(200, readEvents(Number(query.get("limit") ?? 200)).reverse());
    return null;
};
