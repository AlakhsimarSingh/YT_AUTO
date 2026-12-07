// The studio on GitHub: the whole pipeline without the laptop.
// .github/workflows/studio.yml runs these, every hour and whenever the
// dashboard on your phone asks for something:
//
//   apply      do what the phone asked (STUDIO_REQUEST: {method, path, body},
//              the same calls the dashboard makes to its own server)
//   step       work through the queue, then let the Producer queue the next
//              step, until the time runs out or the free quota does (a job
//              that has to wait goes back in the queue; the next run carries on)
//   snapshot   the dashboard as a static site for GitHub Pages: the app, every
//              page's data as JSON, the videos and their posters
//
// Everything is committed back to the repo between runs (pipeline/state,
// the screenplays and scripts, voices), so the next run starts where this
// one stopped. Use one studio at a time: this, or the dashboard on the laptop.

import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { history, listSeasons } from "./artifacts";
import { handleApi, poster } from "./dashboard/api";
import { listEpisodes } from "./episodes";
import { enqueue, listJobs, readJob } from "./jobs";
import { nextStep } from "./producer";
import { getControl, logEvent, setActivity } from "./state";

process.env.WILLOWMERE_STUDIO = "1"; // the queue is run here, in the foreground

const args = process.argv.slice(2);
const flag = (name: string, dflt?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};

// --- apply ----------------------------------------------------------------------------------
const apply = async () => {
  const raw = process.env.STUDIO_REQUEST ?? "";
  if (!raw.trim()) return console.log("Nothing asked.");
  const req = JSON.parse(raw) as { method?: string; path?: string; body?: Record<string, unknown> };
  const method = String(req.method ?? "POST").toUpperCase();
  const path = String(req.path ?? "");
  // Only the dashboard's own actions, nothing else.
  if (!path.startsWith("/api/") || method === "GET") throw new Error(`Not a dashboard action: ${method} ${path}`);
  const r = await handleApi(method, path, new URLSearchParams(), req.body ?? {});
  if (!r) throw new Error(`Unknown action: ${method} ${path}`);
  console.log(`${method} ${path} -> ${r.status}`, JSON.stringify(r.body).slice(0, 400));
  if (r.status >= 400) logEvent("error", `From your phone: ${method} ${path} didn't work: ${JSON.stringify(r.body).slice(0, 200)}`);
};

// --- step -------------------------------------------------------------------------------------
// Runs queued jobs one after another (each in its own process, like the
// laptop's queue), then asks the Producer for the next. Stops when the time's
// up (a long job isn't started near the end), on a quota wait, or when paused.
const LONG = new Set(["render", "direct", "rewrite", "redirect", "season"]);
const step = () => {
  const minutes = Number(flag("minutes", "300"));
  const end = Date.now() + minutes * 60_000;
  // A job left "running" was cut off (a run that hit GitHub's limit, or the
  // laptop handing over): it gets another go.
  for (const j of listJobs()) if (j.status === "running") writeFileSync(`pipeline/state/jobs/${j.id}.json`, JSON.stringify({ ...j, status: "queued" }, null, 1));
  for (;;) {
    if (getControl().paused) return console.log("Paused.");
    let job = listJobs().find((j) => j.status === "queued");
    if (!job) {
      if (!getControl().producing) return console.log("Making episodes automatically is off.");
      const next = nextStep();
      if (!("job" in next)) {
        setActivity({ state: "idle", what: next.stop, ...(next.episode ? { episode: next.episode } : {}) });
        return console.log(`Nothing to do: ${next.stop}`);
      }
      logEvent("info", `Next: ${next.why}`);
      job = enqueue(next.job);
    }
    const left = end - Date.now();
    if (left < (LONG.has(job.kind) ? 45 : 10) * 60_000) return console.log(`Out of time for ${job.kind}; the next run starts it.`);
    console.log(`\n== ${job.kind} ${job.owner}`);
    const r = spawnSync("npx", ["tsx", "pipeline/cli.ts", "job", job.id], { stdio: "inherit", shell: process.platform === "win32", env: process.env, timeout: left });
    if (r.status === 3) return console.log("Waiting for the free quota; the next run carries on.");
    const after = readJob(job.id);
    if (after?.status === "running") {
      // Killed by the time limit: back in the queue.
      writeFileSync(`pipeline/state/jobs/${job.id}.json`, JSON.stringify({ ...after, status: "queued" }, null, 1));
      return console.log("Ran out of time mid-job; it'll be redone next run.");
    }
  }
};

// --- snapshot ------------------------------------------------------------------------------------
// Every GET the dashboard makes, written as a file, so the same app runs on
// GitHub Pages: /api/episodes/Ep04-TheOffer -> data/episodes/Ep04-TheOffer.json.
const snapshot = async () => {
  const out = args[1] ?? "_site";
  mkdirSync(`${out}/data`, { recursive: true });
  const put = async (path: string, query = "") => {
    const r = await handleApi("GET", path, new URLSearchParams(query));
    if (!r || r.status !== 200) return;
    const file = `${out}/data/${path.replace(/^\/api\//, "")}.json`;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(r.body));
  };
  for (const p of ["/api/overview", "/api/episodes", "/api/jobs", "/api/seasons", "/api/agents", "/api/books"]) await put(p);
  await put("/api/events", "limit=150");
  const cards = listEpisodes();
  for (const e of cards) {
    await put(`/api/episodes/${e.id}`);
    for (const r of history(e.id)) if (r.file) await put(`/api/history/${e.id}/${r.n}`);
  }
  for (const s of listSeasons()) {
    await put(`/api/seasons/${s.id}`);
    for (const r of history(s.id)) if (r.file) await put(`/api/history/${s.id}/${r.n}`);
  }
  for (const j of listJobs().slice(-30)) await put(`/api/jobs/${j.id}/log`);
  // The videos and their posters.
  mkdirSync(`${out}/media/posters`, { recursive: true });
  // The newest 20 (a Pages site is capped at 1 GB); every video stays in the "studio" release.
  const shown = cards.filter((e) => e.video && existsSync(`out/${e.video}`)).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 20);
  for (const e of shown) {
    if (!e.video) continue;
    copyFileSync(`out/${e.video}`, `${out}/media/${e.video}`);
    const p = poster(e.video);
    if (p) copyFileSync(p, `${out}/media/posters/${e.video}.jpg`);
  }
  // The app, told it's the static studio (which repo to ask for changes).
  cpSync("pipeline/dashboard/public", out, { recursive: true });
  const repo = process.env.GITHUB_REPOSITORY ?? "";
  const html = readFileSync(`${out}/index.html`, "utf8").replace("<head>", `<head>\n<script>window.STUDIO = ${JSON.stringify({ repo, workflow: "studio.yml", ref: process.env.GITHUB_REF_NAME ?? "main" })};</script>`);
  writeFileSync(`${out}/index.html`, html);
  writeFileSync(`${out}/data/version.json`, JSON.stringify({ at: new Date().toISOString(), sha: process.env.GITHUB_SHA ?? "", run: process.env.GITHUB_RUN_ID ?? "" }));
  writeFileSync(`${out}/.nojekyll`, "");
  console.log(`Snapshot in ${out}: ${readdirSync(`${out}/data`).length} data entries, ${cards.filter((c) => c.video).length} videos`);
};

const commands: Record<string, () => unknown> = { apply, step, snapshot };
const run = commands[args[0]];
if (!run) {
  console.error("studio <apply|step|snapshot>");
  process.exit(1);
}
Promise.resolve(run()).catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
