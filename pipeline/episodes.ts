// Every episode with where it's up to, for the dashboard: from the scripts,
// the director's work folders, the renders in out/ and the approvals.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import type { Problem } from "./qa";
import type { WorkStatus } from "./agents/director";
import { getApprovals, getControl, type Approval } from "./state";
import { history, isHandMade, pathOf, read, seasonOf } from "./artifacts";
import { describe, listJobs } from "./jobs";
import { listNotes } from "./memory";

export type Stage = "writing" | "written" | "blocked" | "directing" | "voicing" | "failed" | "ready" | "rendered" | "approved" | "rejected" | "scheduled" | "posted";

export type EpisodeCard = {
  id: string;
  title: string;
  part: number;
  seconds: number | null;
  posterAt: number | null; // seconds in: a frame with no caption over it
  draft: boolean; // written by the pipeline (not by hand)
  stage: Stage;
  round: number | null; // director rounds used
  problems: Problem[];
  video: string | null; // file name in out/
  approval: Approval | null;
  updated: string;
};

export const videoFile = (id: string) => `${id.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}.mp4`;

// Listing episodes means compiling them (a few seconds): cache it until a script changes.
type ScriptCard = { id: string; title: string; part: number; seconds: number | null; posterAt: number | null; draft: boolean };
let cache: { key: string; list: ScriptCard[] } | null = null;
const scriptsKey = () => {
  const files = ["src/episodes", "src/episodes/drafts"].flatMap((d) => (existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".ts")).map((f) => `${d}/${f}`) : []));
  return files.map((f) => `${f}:${statSync(f).mtimeMs}`).join("|");
};
const listScripts = (): ScriptCard[] => {
  const key = scriptsKey();
  if (cache?.key === key) return cache.list;
  const r = spawnSync("npx", ["tsx", "pipeline/list-episodes.ts"], { encoding: "utf8", shell: true, maxBuffer: 16 * 1024 * 1024 });
  const line = `${r.stdout}`.split(/\r?\n/).find((l) => l.startsWith("@@"));
  const list = line ? JSON.parse(line.slice(2)) : [];
  cache = { key, list };
  return list;
};

const readStatus = (id: string): WorkStatus | null => {
  const f = `pipeline/work/${id}/status.json`;
  try {
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as WorkStatus) : null;
  } catch {
    return null;
  }
};

export const listEpisodes = (): EpisodeCard[] => {
  const approvals = getApprovals();
  const auto = getControl().autoApprove;
  const scripts = listScripts();
  const ids = new Set(scripts.map((s) => s.id));
  // Episodes the director is still working on (or gave up on) aren't in the scripts yet.
  const work = existsSync("pipeline/work") ? readdirSync("pipeline/work").filter((d) => !ids.has(d) && existsSync(`pipeline/work/${d}/status.json`)) : [];
  const cards: EpisodeCard[] = [];
  for (const s of [...scripts, ...work.map((id) => ({ id, title: readStatus(id)?.title ?? id, part: readStatus(id)?.part ?? 0, seconds: null, posterAt: null, draft: true }))]) {
    const st = readStatus(s.id);
    const video = existsSync(`out/${videoFile(s.id)}`) ? videoFile(s.id) : null;
    const approval = approvals[s.id] ?? null;
    let stage: Stage;
    if (st && st.stage !== "ready") stage = st.stage;
    else if (approval) stage = approval.decision;
    else if (video) stage = auto ? "approved" : "rendered";
    else stage = "ready";
    const times = [st?.at, approval?.at, video ? new Date(statSync(`out/${video}`).mtimeMs).toISOString() : undefined].filter(Boolean) as string[];
    cards.push({
      id: s.id,
      title: s.title,
      part: s.part,
      seconds: s.seconds,
      posterAt: s.posterAt,
      draft: s.draft,
      stage,
      round: st?.round ?? null,
      problems: st?.problems ?? [],
      video,
      approval: approval ?? (video && auto ? { decision: "approved", at: times[times.length - 1] ?? "", by: "auto" } : null),
      updated: times.sort().pop() ?? "",
    });
  }
  return cards.sort((a, b) => a.part - b.part || a.id.localeCompare(b.id));
};

// One episode in full: its documents, how fresh each is, the director's
// rounds, the last full check, the notes that apply, its history and jobs.
export const episodeDetail = (id: string) => {
  const card = listEpisodes().find((e) => e.id === id);
  if (!card) return null;
  const work = `pipeline/work/${id}`;
  const rounds = existsSync(work)
    ? readdirSync(work)
        .filter((f) => /^qa-round-\d+\.json$/.test(f))
        .map((f) => ({ round: Number(f.match(/\d+/)![0]), ...(JSON.parse(readFileSync(`${work}/${f}`, "utf8")) as { stage: string; ok: boolean; problems: Problem[] }) }))
        .sort((a, b) => a.round - b.round)
    : [];
  const mtime = (p: string | null) => (p && existsSync(p) ? statSync(p).mtimeMs : 0);
  const sp = pathOf(id, "screenplay");
  const sc = pathOf(id, "script");
  const video = card.video ? `out/${card.video}` : null;
  const season = seasonOf(id);
  const qaLatest = existsSync(`${work}/qa-latest.json`) ? JSON.parse(readFileSync(`${work}/qa-latest.json`, "utf8")) : null;
  return {
    ...card,
    season: season ? { id: season.id, title: season.title } : null,
    handMade: isHandMade(id),
    screenplay: read(id, "screenplay"),
    script: read(id, "script"),
    files: { screenplay: sp, script: sc },
    // The screenplay was changed (by you or the Writer, through the studio)
    // after the script was last made / the video made before the script's latest change.
    scriptBehind: history(id).some((r) => r.kind === "screenplay" && new Date(r.at).getTime() > mtime(sc) + 1000),
    videoBehind: video !== null && mtime(sc) > mtime(video) + 1000,
    rounds,
    qaLatest,
    notes: listNotes().filter((n) => (n.scope.kind === "episode" && n.scope.id === id) || (n.scope.kind === "season" && n.scope.id === season?.id)),
    history: history(id).slice().reverse(),
    jobs: listJobs().filter((j) => j.owner === id).slice(-8).reverse().map((j) => ({ ...j, label: describe(j) })),
  };
};
