// Work the dashboard asks for, done one at a time in the background:
//   rewrite   an agent changes a screenplay, script or season plan as you asked
//   redirect  the Director brings a script back in line with its screenplay
//   check     every QA check on an episode (after you edit its script by hand)
//   render    voices, sound and video for an episode
//   write     the Writer's first screenplay for a planned episode (then the Critic)
//   direct    the Director's first script for a written screenplay (then QA)
//   season    the Showrunner reads a book and plans a new season (then the Critic)
// The Producer (pipeline/producer.ts) queues write/direct/render/season by
// itself, whenever the queue goes quiet.
// One at a time, because voices and renders must never run twice at once.
// Each job is a file in pipeline/state/jobs/, so the queue survives a
// restart; its output goes to <id>.log next to it. Pausing the pipeline
// holds the queue.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { getControl, logEvent } from "./state";

const DIR = "pipeline/state/jobs";

export type JobSpec =
  | { kind: "rewrite"; target: "screenplay" | "script" | "plan"; owner: string; instruction: string }
  | { kind: "redirect"; owner: string }
  | { kind: "check"; owner: string }
  | { kind: "render"; owner: string }
  | { kind: "write"; owner: string }
  | { kind: "direct"; owner: string }
  | { kind: "season"; owner: string; book: number };
export type Job = JobSpec & { id: string; status: "queued" | "running" | "done" | "failed"; created: string; started?: string; ended?: string; result?: string };

const path = (id: string) => `${DIR}/${id}.json`;
export const readJob = (id: string) => (existsSync(path(id)) ? (JSON.parse(readFileSync(path(id), "utf8")) as Job) : null);
export const saveJob = (j: Job) => {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(path(j.id), JSON.stringify(j, null, 1));
};
export const listJobs = (): Job[] =>
  existsSync(DIR)
    ? readdirSync(DIR)
        .filter((f) => f.endsWith(".json"))
        .map((f) => JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as Job)
        .sort((a, b) => a.created.localeCompare(b.created))
    : [];
export const jobLog = (id: string) => (existsSync(`${DIR}/${id}.log`) ? readFileSync(`${DIR}/${id}.log`, "utf8").slice(-6000) : "");

export const describe = (j: JobSpec) =>
  j.kind === "rewrite"
    ? `${j.target === "plan" ? "Showrunner" : j.target === "screenplay" ? "Writer" : "Director"}: ${j.instruction.slice(0, 80)}`
    : j.kind === "redirect"
      ? `Director: bring the script in line with the screenplay`
      : j.kind === "check"
        ? `Checking ${j.owner}`
        : j.kind === "write"
          ? `Writer: the screenplay for ${j.owner}`
          : j.kind === "direct"
            ? `Director: the script for ${j.owner}`
            : j.kind === "season"
              ? `Showrunner: a new season${j.owner ? ` (${j.owner})` : ""}`
              : `Rendering ${j.owner}`;

export const enqueue = (spec: JobSpec): Job => {
  const job: Job = { ...spec, id: `${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`, status: "queued", created: new Date().toISOString() };
  saveJob(job);
  logEvent("info", `Queued: ${describe(spec)}`, { id: spec.owner });
  pump();
  return job;
};

// What to do when the queue is empty (the Producer registers itself here).
let idle: () => void = () => {};
export const onIdle = (fn: () => void) => {
  idle = fn;
};

// Start the next queued job if nothing is running (and we're not paused).
let running: string | null = null;
export const pump = () => {
  // The GitHub studio runs the queue itself, one job after another, in the foreground.
  if (process.env.WILLOWMERE_STUDIO) return;
  if (running || getControl().paused) return;
  const next = listJobs().find((j) => j.status === "queued");
  if (!next) return idle();
  running = next.id;
  saveJob({ ...next, status: "running", started: new Date().toISOString() });
  const log = openSync(`${DIR}/${next.id}.log`, "a");
  const child = spawn("npx", ["tsx", "pipeline/cli.ts", "job", next.id], { shell: true, stdio: ["ignore", log, log], windowsHide: true });
  child.on("exit", (code) => {
    const j = readJob(next.id);
    if (j && j.status === "running") saveJob({ ...j, status: code === 0 ? "done" : "failed", ended: new Date().toISOString(), result: j.result ?? (code === 0 ? "Done" : "Failed: see the log") });
    running = null;
    pump();
  });
};

// After a restart, anything that was running gets another go.
export const resumeQueue = () => {
  for (const j of listJobs()) if (j.status === "running") saveJob({ ...j, status: "queued" });
  pump();
};
