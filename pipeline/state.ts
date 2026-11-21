// The pipeline's shared state, as small files in pipeline/state/ (the
// dashboard reads and changes them; the pipeline obeys them):
//   control.json    paused? approving automatically?
//   approvals.json  per episode: approved / rejected, when, by whom
//   activity.json   what the pipeline is doing right now (or waiting for)
//   events.jsonl    everything that happened, newest last

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

export const STATE_DIR = "pipeline/state";
const path = (f: string) => `${STATE_DIR}/${f}`;

const readJson = <T>(f: string, fallback: T): T => {
  try {
    return existsSync(path(f)) ? { ...fallback, ...JSON.parse(readFileSync(path(f), "utf8")) } : fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (f: string, v: unknown) => {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(path(f), JSON.stringify(v, null, 1));
};

// --- control -----------------------------------------------------------------
// paused: the pipeline finishes its current step, then waits.
// autoApprove: finished episodes go straight into the posting queue.
// producing: the Producer starts the next episode by itself (pipeline/producer.ts).
// buffer: how many finished episodes to keep ready (6 = two weeks at 3 a week).
// nextBook: the Gutenberg id of the book for the next season (else the shortlist's next).
export type Control = { paused: boolean; autoApprove: boolean; producing: boolean; buffer: number; nextBook: number | null };
export const getControl = () => readJson<Control>("control.json", { paused: false, autoApprove: true, producing: true, buffer: 6, nextBook: null });
export const setControl = (patch: Partial<Control>) => {
  const next = { ...getControl(), ...patch };
  writeJson("control.json", next);
  const what =
    patch.paused !== undefined
      ? patch.paused
        ? "Paused"
        : "Resumed"
      : patch.autoApprove !== undefined
        ? `Auto-approve ${patch.autoApprove ? "on" : "off"}`
        : patch.producing !== undefined
          ? `Making episodes automatically: ${patch.producing ? "on" : "off"}`
          : patch.buffer !== undefined
            ? `Keep ${patch.buffer} episodes ready`
            : `Next season's book chosen`;
  logEvent("control", what, patch);
  return next;
};

// --- approvals ---------------------------------------------------------------
export type Approval = { decision: "approved" | "rejected"; at: string; by: "you" | "auto"; note?: string };
export const getApprovals = () => readJson<Record<string, Approval>>("approvals.json", {});
export const setApproval = (id: string, decision: Approval["decision"], by: Approval["by"], note?: string) => {
  const all = getApprovals();
  all[id] = { decision, at: new Date().toISOString(), by, ...(note ? { note } : {}) };
  writeJson("approvals.json", all);
  logEvent(decision === "approved" ? "approved" : "rejected", `${id} ${decision}${by === "auto" ? " automatically" : ""}`, { id, note });
};

// --- activity ----------------------------------------------------------------
export type Activity = { state: "idle" | "working" | "waiting" | "paused"; what: string; until?: string; episode?: string; at: string };
export const getActivity = () => readJson<Activity>("activity.json", { state: "idle", what: "Nothing running", at: new Date(0).toISOString() });
export const setActivity = (a: Omit<Activity, "at">) => writeJson("activity.json", { ...a, at: new Date().toISOString() });

// --- events ------------------------------------------------------------------
export type EventKind = "control" | "approved" | "rejected" | "director" | "qa" | "voices" | "render" | "wait" | "error" | "info";
export type PipelineEvent = { at: string; kind: EventKind; text: string; data?: unknown };
export const logEvent = (kind: EventKind, text: string, data?: unknown) => {
  mkdirSync(STATE_DIR, { recursive: true });
  appendFileSync(path("events.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), kind, text, ...(data === undefined ? {} : { data }) })}\n`);
};
export const readEvents = (limit = 200): PipelineEvent[] => {
  if (!existsSync(path("events.jsonl"))) return [];
  const lines = readFileSync(path("events.jsonl"), "utf8").trim().split("\n").filter(Boolean);
  return lines
    .slice(-limit)
    .map((l) => {
      try {
        return JSON.parse(l) as PipelineEvent;
      } catch {
        return null;
      }
    })
    .filter((e): e is PipelineEvent => e !== null);
};
