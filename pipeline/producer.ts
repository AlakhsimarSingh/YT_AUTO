// The Producer: what to make next, so there are always enough finished
// episodes waiting to be posted (the buffer, two weeks by default). It
// looks at every season's plan in order and takes the first episode that
// isn't finished, one step at a time:
//
//   no screenplay           -> the Writer writes it (and the Critic reads it)
//   screenplay, no script   -> the Director makes the script (and QA checks it)
//   script, no video        -> render it
//   every season finished   -> the Showrunner plans the next season from the next book
//
// It stops, and says why, when an episode needs you: it needs a set or a
// person built first, or an agent couldn't get it past the checks. Paused
// means it starts nothing new. Nothing here talks to a model; the jobs do.

import { existsSync, readFileSync } from "node:fs";
import { isHandMade, listSeasons, pathOf } from "./artifacts";
import { findBook, newSeasonId, nextBook } from "./books";
import { listEpisodes } from "./episodes";
import { enqueue, listJobs, type JobSpec } from "./jobs";
import { plannedEpisodes, type PlannedEpisode } from "./plan";
import { holder } from "./lock";
import { getActivity, getControl, logEvent, setActivity } from "./state";

export type Step = { job: JobSpec; why: string } | { stop: string; episode?: string };

const status = (id: string) => {
  const f = `pipeline/work/${id}/status.json`;
  try {
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { stage: string; problems?: { what: string }[] }) : null;
  } catch {
    return null;
  }
};

export const nextStep = (): Step => {
  const control = getControl();
  if (control.paused) return { stop: "Paused" };
  const cards = listEpisodes();
  const card = (id: string) => cards.find((c) => c.id === id);
  const banked = cards.filter((c) => c.video && c.stage !== "rejected" && c.stage !== "posted").length;
  if (banked >= control.buffer) return { stop: `${banked} finished episodes are waiting to post (the buffer is ${control.buffer}). Nothing to make yet.` };

  for (const season of listSeasons()) {
    for (const p of plannedEpisodes(season)) {
      const c = card(p.id);
      if (c?.video || c?.stage === "rejected") continue;
      const st = status(p.id);
      const busy = holder(p.id);
      if (busy) return { stop: `${p.id} is being worked on elsewhere (${busy.what})`, episode: p.id };
      // A step that just failed isn't tried again on its own (that could loop all day).
      const last = listJobs().filter((j) => j.owner === p.id).pop();
      if (last?.status === "failed") return { stop: `${p.id} needs you: "${last.result ?? "a step failed"}". Fix it, or run that step again from its page.`, episode: p.id };
      if (st?.stage === "blocked") return { stop: `${p.id} needs building first: ${(st.problems ?? []).map((x) => x.what.replace(/^Needs building: /, "")).join("; ")}. Ask Claude Code to build it, or edit the screenplay so it isn't needed.`, episode: p.id };
      if (st?.stage === "failed") return { stop: `${p.id} needs you: an agent couldn't get it past the checks. Open it to see why, edit it or ask again, then render.`, episode: p.id };
      const hasScript = isHandMade(p.id) || existsSync(pathOf(p.id, "script"));
      const hasScreenplay = existsSync(pathOf(p.id, "screenplay"));
      if (hasScript && (!st || st.stage === "ready")) return { job: { kind: "render", owner: p.id }, why: `${p.id} is checked and ready to render` };
      if (hasScreenplay && (st?.stage === "written" || (isHandMade(p.id) && !hasScript))) return { job: { kind: "direct", owner: p.id }, why: `${p.id}'s screenplay is ready for the Director` };
      if (!hasScreenplay || st?.stage === "writing") return { job: { kind: "write", owner: p.id }, why: `${p.id} "${p.title}" is next in ${season.title}` };
      return { stop: `${p.id} is in an unexpected state (${st?.stage ?? "no status"}): open it to see`, episode: p.id };
    }
  }
  const book = (control.nextBook && findBook(control.nextBook)) || nextBook();
  if (!book) return { stop: "Every book on the shortlist has been used. Add more to pipeline/books.ts." };
  return { job: { kind: "season", owner: newSeasonId(book), book: book.gutenberg }, why: `Every season is made: the next one comes from ${book.title}` };
};

export const findPlanned = (id: string): PlannedEpisode | null => {
  for (const s of listSeasons()) for (const p of plannedEpisodes(s)) if (p.id === id) return p;
  return null;
};

// Called when the queue goes quiet, and every few minutes: start the next step.
let lastStop = "";
export const tick = () => {
  if (listJobs().some((j) => j.status === "queued" || j.status === "running")) return;
  if (!getControl().producing) return;
  const s = nextStep();
  if ("job" in s) {
    lastStop = "";
    logEvent("info", `Next: ${s.why}`);
    enqueue(s.job);
    return;
  }
  if (s.stop !== lastStop) {
    lastStop = s.stop;
    if (s.stop !== "Paused") logEvent("info", s.stop, s.episode ? { id: s.episode } : undefined);
  }
  if (getActivity().state !== "waiting") setActivity({ state: "idle", what: s.stop, ...(s.episode ? { episode: s.episode } : {}) });
};
