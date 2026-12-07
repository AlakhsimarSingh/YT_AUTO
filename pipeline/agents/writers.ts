// The Writer (screenplays) and the Showrunner (season plans). Each takes
// the document as it stands plus an instruction, and returns the whole new
// document; it reads the world bible, the season plan, what the sets can
// show, and its producer's notes. The result is saved through the change
// history, so it can always be compared or put back.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { listSeasons, read as readArtifact, saveSeason, seasonOf, write, type Kind } from "../artifacts";
import { storyCatalog } from "../catalog";
import type { Llm, Message } from "../llm";
import { clueFor, plannedEpisodes, type PlannedEpisode } from "../plan";
import { lintScreenplay, review } from "./critic";
import { notesSection } from "../memory";
import { logEvent, setActivity } from "../state";

export const file = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

const section = (doc: string, from: string, to?: string) => {
  const a = doc.indexOf(from);
  if (a < 0) return "";
  const b = to ? doc.indexOf(to, a + from.length) : -1;
  return doc.slice(a, b < 0 ? undefined : b).trim();
};

export const world = () => {
  const bible = file("docs/WORLD_BIBLE.md");
  return [
    "# The world (from the world bible)",
    section(bible, "## What this show is", "## The hybrid format"),
    section(bible, "## Cast", "## Season 1"),
    section(bible, "## Writing rules"),
  ].join("\n\n");
};

const clarity = () => section(file("docs/SCRIPTING.md"), "**Write lines people understand the first time.**", "**Time dialogue with");

// The reply's document: the markdown, without any chatter around a fenced block.
export const extractDoc = (reply: string) => {
  const m = reply.match(/```(?:markdown|md)?\s*\n([\s\S]*?)```/);
  return `${(m ? m[1] : reply).trim()}\n`;
};

export type RewriteJob = { owner: string; instruction: string };

export const rewriteScreenplay = async (job: RewriteJob, llm: Pick<Llm, "chat">) => {
  const current = readArtifact(job.owner, "screenplay");
  if (current === null) throw new Error(`${job.owner} has no screenplay yet`);
  const season = seasonOf(job.owner);
  setActivity({ state: "working", what: `The Writer is reworking "${job.owner}"`, episode: job.owner });
  const system = [
    "You are the Writer of Willowmere, a cozy-looking but grown-up animated village drama for YouTube Shorts and Instagram Reels (vertical, about 50-70 seconds an episode).",
    "You rewrite an episode's screenplay as asked. Keep its format (the header with source beat, situation, turn, line that lands, arc beat, clue; then the scenes in screenplay style). Change what the instruction asks, keep what it doesn't.",
    "Every episode needs: something heard in the first second, the turn by the middle, a line that lands, a cliffhanger (a question, not an answer), and one hidden clue, never pointed at. Simple, human dialogue in full sentences.",
    "Scenes can only happen where the sets exist, with the cast that exists (below).",
    "Reply with the whole screenplay in one ```markdown block.",
    "",
    world(),
    "",
    "# Writing for first-watch clarity",
    clarity(),
    "",
    season ? `# This season's plan\n${readArtifact(season.id, "plan") ?? ""}` : "",
    "",
    storyCatalog(),
    notesSection("writer", { episode: job.owner, season: season?.id }),
  ].join("\n");
  const reply = await llm.chat(
    "smart",
    [
      { role: "system", content: system },
      { role: "user", content: [`Rewrite the screenplay for ${job.owner}:`, "", `> ${job.instruction}`, "", "# The screenplay as it stands", current].join("\n") },
    ],
    { temperature: 0.7, purpose: `writer ${job.owner}` },
  );
  return save(job, "screenplay", "writer", extractDoc(reply));
};

export const rewriteSeason = async (job: RewriteJob, llm: Pick<Llm, "chat">) => {
  const current = readArtifact(job.owner, "plan");
  if (current === null) throw new Error(`Season ${job.owner} has no plan`);
  setActivity({ state: "working", what: `The Showrunner is reworking the season plan` });
  const system = [
    "You are the Showrunner of Willowmere, a village drama where every season is one of the village's tales, adapted from a public-domain book.",
    "You rewrite the season plan as asked: the arc, the episode table (situation, turn, arc beat for each), the hidden clues and the countdown. Keep its format; change what the instruction asks and what it forces, keep the rest.",
    "Episodes already made are canon: don't change what happens in them unless told to.",
    "Reply with the whole plan in one ```markdown block.",
    "",
    world(),
    notesSection("showrunner", { season: job.owner }),
  ].join("\n");
  const reply = await llm.chat(
    "smart",
    [
      { role: "system", content: system },
      { role: "user", content: [`Rework the plan for season ${job.owner}:`, "", `> ${job.instruction}`, "", "# The plan as it stands", current].join("\n") },
    ],
    { temperature: 0.7, purpose: `showrunner ${job.owner}` },
  );
  return save(job, "plan", "showrunner", extractDoc(reply));
};

// --- a new screenplay, from the season plan -------------------------------------------------------
// Draft, then the Critic: what lint finds must be fixed; the editor's read
// gets up to two rounds. Ends written, blocked (it needs a set or a person
// we haven't built), or failed.

export type WriteResult = { ok: boolean; blocked: string[]; problems: string[]; rounds: number };
const MAX_REVISIONS = 2;

const SCREENPLAY_FORMAT = [
  "Format (exactly like the example):",
  '- "# Episode <n>: "<Title>"", then **Source beat:**, then the header bullets: **Situation:**, **Turn (by the middle):**, **Line that lands:**, **Arc beat:**, **Cliffhanger:**, **Hidden clue:**, **Sets:** (set ids, comma-separated), **Length:**, and **Needs building:** none (or what must be built first).',
  '- Then "---" and the scenes: a heading like **EXT. VILLAGE SQUARE: GOLDEN HOUR**, what we see in *italics*, and each line of dialogue as **NAME**: words, or **NAME** *(direction)*: words. [beat] and [pause] for silences.',
  '- The last line: *... Sting. Black. End card: "Part <next n>: <next title>".*',
].join("\n");

const statusFile = (id: string) => `pipeline/work/${id}/status.json`;
const setStatus = (p: PlannedEpisode, stage: "writing" | "written" | "blocked" | "failed", problems: string[] = []) => {
  mkdirSync(`pipeline/work/${p.id}`, { recursive: true });
  writeFileSync(
    statusFile(p.id),
    JSON.stringify({ id: p.id, title: p.title, part: p.n, stage, round: 0, problems: problems.map((what) => ({ check: "critic", what })), at: new Date().toISOString() }, null, 1),
  );
};

export const writeScreenplay = async (p: PlannedEpisode, llm: Pick<Llm, "chat" | "json">): Promise<WriteResult> => {
  const season = listSeasons().find((s) => s.id === p.season)!;
  const plan = readArtifact(season.id, "plan") ?? "";
  if (!season.episodes.includes(p.id)) saveSeason({ ...season, episodes: [...season.episodes, p.id] });
  setStatus(p, "writing");
  setActivity({ state: "working", what: `The Writer is writing "${p.title}" (${p.id})`, episode: p.id });
  logEvent("info", `The Writer started ${p.id} "${p.title}"`, { id: p.id });

  // The episodes before it, for continuity (the last two in full).
  const before = plannedEpisodes(season)
    .filter((e) => e.n < p.n)
    .slice(-2)
    .map((e) => readArtifact(e.id, "screenplay"))
    .filter(Boolean);
  const clue = clueFor(plan, p.n);
  const scope = { episode: p.id, season: season.id };
  const system = [
    "You are the Writer of Willowmere, a cozy-looking but grown-up animated village drama for YouTube Shorts and Instagram Reels (vertical, about 50-70 seconds an episode).",
    "You write one episode's screenplay from its row in the season plan. Keep what the plan says happens; you choose the scenes, the dialogue and what we see.",
    "Every episode needs: something heard in the first second, the turn by the middle, a line that lands, a cliffhanger (a question, not an answer), and one hidden clue, never pointed at. Simple, human dialogue in full sentences, about 110-200 words of it.",
    "Use only the sets and people that exist (below). If the plan's beat happens somewhere we don't have, move it to a set we do have, if the story survives that. If it truly can't, write it anyway as best you can on our sets, and say what's needed on the **Needs building:** line.",
    SCREENPLAY_FORMAT,
    "Reply with the whole screenplay in one ```markdown block.",
    "",
    world(),
    "",
    "# Writing for first-watch clarity",
    clarity(),
    "",
    storyCatalog(),
    "",
    "# An example screenplay (Episode 3), for the format and the voice",
    file("docs/episodes/ep03-stolen.md"),
    notesSection("writer", scope),
  ].join("\n");
  const brief = [
    `Write Episode ${p.n}, "${p.title}" (${p.id}).`,
    "",
    "# Its row in the season plan",
    ...Object.entries(p.row).map(([k, v]) => `- ${k}: ${v}`),
    clue ? `- Hidden clue: ${clue}` : "",
    p.next ? `- The end card: "Part ${p.next.n}: ${p.next.title}"` : "- This is the season's last episode.",
    "",
    "# Later in the season: don't give these away",
    "These are revealed in later episodes. This episode must not reveal, confirm or explain them; it may only go as far as its own row says (a hint, a look, a question).",
    ...plannedEpisodes(season)
      .filter((e) => e.n > p.n)
      .map((e) => `- Ep ${e.n} reveals: ${[e.row["The turn"], e.row["Arc beat"]].filter(Boolean).join(" / ")}`),
    "",
    `# The season plan\n${plan}`,
    "",
    before.length ? `# The episodes just before it\n${before.join("\n\n---\n\n")}` : "",
  ].join("\n");

  const convo: Message[] = [
    { role: "system", content: system },
    { role: "user", content: brief },
  ];
  let doc = extractDoc(await llm.chat("smart", convo, { temperature: 0.8, purpose: `writer ${p.id}` }));
  write(p.id, "screenplay", doc, "writer", "First draft, from the season plan");
  let reviews = 0;
  for (let round = 1; ; round++) {
    const lint = lintScreenplay(doc);
    let problems = lint.problems;
    if (lint.ok && reviews < MAX_REVISIONS) {
      const r = await review("screenplay", doc, brief, llm, scope);
      reviews++;
      problems = r.problems;
      if (r.ok) problems = [];
    }
    if (!problems.length) {
      if (lint.needsBuilding.length) {
        setStatus(p, "blocked", lint.needsBuilding.map((n) => `Needs building: ${n}`));
        logEvent("info", `${p.id} is written, but needs building first: ${lint.needsBuilding.join("; ")}. Ask Claude Code to build it, or edit the screenplay so it isn't needed.`, { id: p.id });
        setActivity({ state: "idle", what: `${p.id} needs building first` });
        return { ok: true, blocked: lint.needsBuilding, problems: [], rounds: round };
      }
      setStatus(p, "written");
      logEvent("info", `The Writer finished ${p.id} "${p.title}" (${round} draft${round > 1 ? "s" : ""}); the Critic is happy`, { id: p.id });
      setActivity({ state: "idle", what: `Screenplay ready: ${p.id}` });
      return { ok: true, blocked: [], problems: [], rounds: round };
    }
    // Still using a set or person we don't have, and nothing else wrong:
    // that's not a failure, it's something to build. Wait for it.
    if (round > MAX_REVISIONS + 1 && lint.missing?.length && lint.problems.length === lint.missing.length) {
      const needs = [...new Set([...lint.needsBuilding, ...lint.missing])];
      setStatus(p, "blocked", needs.map((n) => `Needs building: ${n}`));
      logEvent("info", `${p.id} is written, but it needs building first: ${needs.join("; ")}. Ask Claude Code to build it, or edit the screenplay so it isn't needed.`, { id: p.id });
      setActivity({ state: "idle", what: `${p.id} needs building first` });
      return { ok: true, blocked: needs, problems: [], rounds: round };
    }
    if (round > MAX_REVISIONS + 1) {
      setStatus(p, "failed", problems);
      logEvent("error", `The Writer couldn't get ${p.id} past the Critic: ${problems.slice(0, 2).join(" · ")}`, { id: p.id });
      setActivity({ state: "idle", what: `${p.id} needs you: see its screenplay` });
      return { ok: false, blocked: [], problems, rounds: round };
    }
    convo.push({ role: "assistant", content: `\`\`\`markdown\n${doc}\`\`\`` }, { role: "user", content: `The Critic sent it back:\n${problems.map((x) => `- ${x}`).join("\n")}\n\nFix these, keep everything else, and reply with the whole screenplay again.` });
    doc = extractDoc(await llm.chat("smart", convo, { temperature: 0.6, purpose: `writer ${p.id} revision ${round}` }));
    write(p.id, "screenplay", doc, "writer", `Revised for the Critic: ${problems[0]}`);
  }
};

const save = (job: RewriteJob, kind: Kind, by: "writer" | "showrunner", text: string) => {
  const rev = write(job.owner, kind, text, by, job.instruction);
  const what = kind === "plan" ? "season plan" : "screenplay";
  logEvent("info", rev ? `The ${by === "writer" ? "Writer" : "Showrunner"} rewrote the ${what} for ${job.owner}` : `The ${what} for ${job.owner} came back unchanged`, { id: job.owner });
  setActivity({ state: "idle", what: rev ? `New ${what} for ${job.owner}` : "Nothing running" });
  return rev;
};
