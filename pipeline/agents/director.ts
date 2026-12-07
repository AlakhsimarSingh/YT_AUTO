// The director: turns a screenplay into an episode script (the same code
// format the hand-made episodes use), then fixes it until every check passes.
//
//   screenplay ──► draft ──► QA ──► fix ──► QA ... (up to DIRECTOR_ROUNDS)
//                              │ passes
//                              ▼
//                    record the voices ──► full QA ──► fix ... (same budget)
//
// Or, given an instruction ("make the kettle shot a close-up"), it revises
// an existing script the same way: in place, keeping everything else.
//
// It can only use what exists (pipeline/catalog.ts): locations, marks,
// cameras, cast, gestures, sounds. It reads its producer's notes
// (pipeline/memory.ts). Every round is saved in pipeline/work/<id>/, and the
// accepted script is recorded in the change history (pipeline/artifacts.ts).

import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { pathOf, seasonOf, write } from "../artifacts";
import { catalog } from "../catalog";
import { config } from "../config";
import { draftFile, writeDraftIndex } from "../drafts";
import type { Llm, Message } from "../llm";
import { notesSection } from "../memory";
import { qa as runQa, type Problem, type QaResult } from "../qa";
import { logEvent, setActivity } from "../state";

// Where an episode is up to, for the dashboard (pipeline/work/<id>/status.json).
export type WorkStatus = {
  id: string;
  title: string;
  part: number;
  stage:
    | "writing"
    | "written"
    | "blocked"
    | "directing"
    | "voicing"
    | "ready"
    | "failed";
  round: number;
  problems: Problem[];
  at: string;
};
const saveStatus = (work: string, s: Omit<WorkStatus, "at">) =>
  writeFileSync(
    `${work}/status.json`,
    JSON.stringify({ ...s, at: new Date().toISOString() }, null, 1),
  );

// A new episode from its screenplay, or (with `revise`) a change to an
// existing script, from you or a critic.
export type DirectorJob = {
  id: string;
  part: number;
  title: string;
  screenplay: string;
  endCard?: string;
  revise?: { instruction: string };
};
export type DirectorResult = {
  ok: boolean;
  file: string;
  rounds: number;
  problems: Problem[];
};

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

export const directorSystemPrompt = (
  ctx: { episode?: string; season?: string } = {},
) =>
  [
    "You are the director of Willowmere, a cozy, grown-up animated village drama for YouTube Shorts and Instagram Reels (vertical, about 50-70 seconds).",
    "You turn a screenplay into an episode script: a TypeScript file in the exact format below. A renderer and an automatic QA read it; nothing else does.",
    "",
    "Rules:",
    "- Use only what the catalogue lists: its locations, marks, cameras, cast ids, gestures, emotions, carry items, sound effects, moods, times of day. Anything else is a compile error. Where no mark fits, use a nearby [x, z] point.",
    "- Keep the screenplay's dialogue word for word. Lines must be speakable in the cast's voices.",
    "- Follow the scripting guide, especially: time dialogue with after()/withCue(); a hook heard in the first second; mark the `turn` (by the middle); `tension` stretches with fast cuts; `holds` for meant silences; end on a sting or `cutToBlack`; at least a third of shots still; vary angles; reaction shots on the listener as a line lands; story text only via `writing` on a surface or a held phone, filmed in an insert.",
    '- A new episode lives in src/episodes/drafts/, so imports go up two levels: from "../../director/types" and "../../world/locations/<module>". Export it as `export const draft = episode({...})` (one location) or `export const draft: MultiEpisode = {... scenes: [a, b] as unknown as MultiEpisode["scenes"] }` (several).',
    "- When revising an existing file, keep its imports and its export name exactly.",
    "- Reply with the whole file in one ```ts block, and nothing after it.",
    "",
    "# The scripting guide",
    read("docs/SCRIPTING.md"),
    "",
    catalog(),
    "",
    "# Example: a one-location episode (src/episodes/ep03-stolen.ts)",
    "```ts",
    read("src/episodes/ep03-stolen.ts"),
    "```",
    "",
    "# Example: an episode built from a scene (src/episodes/ep02-notes.ts)",
    "```ts",
    read("src/episodes/ep02-notes.ts"),
    "```",
    notesSection("director", ctx),
  ].join("\n");

// The code from a reply, with the usual slips fixed: import depth for where
// the file lives, and the export name (`draft`, or the one it already had).
export const extractCode = (
  reply: string,
  where: { inDrafts: boolean; exportName?: string } = { inDrafts: true },
) => {
  const m = reply.match(/```(?:ts|typescript|tsx)?\s*\n([\s\S]*?)```/);
  let code = (m ? m[1] : reply).trim();
  code = code.replace(
    /from "(?:\.\.\/)+(director|world|characters|audio|lib)\//g,
    `from "${where.inDrafts ? "../../" : "../"}$1/`,
  );
  code = code.replace(
    /export const (\w+)(\s*[:=])/,
    `export const ${where.exportName ?? "draft"}$2`,
  );
  return `${code}\n`;
};

const feedback = (r: QaResult) =>
  [
    "The QA found these problems. Fix all of them and reply with the whole corrected file in one ```ts block.",
    "Keep the dialogue as it is unless a problem is about a line itself.",
    "",
    ...r.problems.map((p, i) => `${i + 1}. [${p.where}] ${p.what}`),
  ].join("\n");

export type DirectorDeps = {
  llm: Pick<Llm, "chat">;
  qa?: (id: string, file: string, stage: "draft" | "final") => QaResult;
  recordVoices?: () => void;
  log?: (s: string) => void;
};

// Record the voices for every line (only new or changed ones are made).
// Never narrowed to one episode: that would delete everyone else's clips.
export const recordVoices = () => {
  const env = { ...process.env };
  delete env.WILLOWMERE_EPISODES;
  const r = spawnSync("npm", ["run", "voices"], {
    stdio: "inherit",
    shell: true,
    env,
  });
  if (r.status !== 0) throw new Error("npm run voices failed");
};

export const direct = async (
  job: DirectorJob,
  deps: DirectorDeps,
): Promise<DirectorResult> => {
  const { llm, qa = runQa, recordVoices: voices = recordVoices } = deps;
  const log = (s: string) => {
    (deps.log ?? console.log)(s);
    logEvent("director", s, { id: job.id });
  };
  const work = `pipeline/work/${job.id}`;
  const status = (
    stage: WorkStatus["stage"],
    round: number,
    problems: Problem[] = [],
  ) =>
    saveStatus(work, {
      id: job.id,
      title: job.title,
      part: job.part,
      stage,
      round,
      problems,
    });
  mkdirSync(work, { recursive: true });

  // Revising works on the script where it lives (a hand-made one in place);
  // a new episode is a draft.
  const file = job.revise ? pathOf(job.id, "script") : draftFile(job.id);
  const original = job.revise
    ? existsSync(file)
      ? readFileSync(file, "utf8")
      : null
    : null;
  if (job.revise && original === null)
    throw new Error(`${job.id} has no script to revise`);
  if (!job.revise) writeFileSync(`${work}/screenplay.md`, job.screenplay);
  const where = {
    inDrafts: file.includes("/drafts/"),
    exportName: original?.match(/export const (\w+)\s*[:=]/)?.[1],
  };

  const messages: Message[] = [
    {
      role: "system",
      content: directorSystemPrompt({
        episode: job.id,
        season: seasonOf(job.id)?.id,
      }),
    },
    {
      role: "user",
      content: job.revise
        ? [
            `Here is episode "${job.id}" ("${job.title}") as it stands, with its screenplay. Make this change, and nothing else unless the checks need it:`,
            "",
            `> ${job.revise.instruction}`,
            "",
            "# The screenplay",
            job.screenplay,
            "",
            "# The current file",
            "```ts",
            original!,
            "```",
          ].join("\n")
        : [
            `Direct this screenplay as episode id "${job.id}", part ${job.part}, title "${job.title}"${job.endCard ? `, endCard "${job.endCard}"` : ""}.`,
            "",
            job.screenplay,
          ].join("\n"),
    },
  ];

  // Put the file back as it was (a revision) or take the draft out.
  const stamp = original !== null ? statSync(file) : null;
  const restore = () => {
    if (original !== null) {
      writeFileSync(file, original);
      utimesSync(file, stamp!.atime, stamp!.mtime); // untouched, as far as anything can tell
    } else rmSync(file, { force: true });
    writeDraftIndex();
  };

  let stage: "draft" | "final" = "draft";
  let last: QaResult = { ok: false, problems: [] };
  try {
    for (let round = 1; round <= config.directorRounds; round++) {
      log(`${job.id}: director round ${round} (${stage})`);
      status("directing", round);
      setActivity({
        state: "working",
        what: `${job.revise ? "Revising" : "Directing"} "${job.title}", round ${round}`,
        episode: job.id,
      });
      const reply = await llm.chat("smart", messages, {
        temperature: 0.5,
        purpose: `director ${job.id} round ${round}`,
      });
      const code = extractCode(reply, where);
      writeFileSync(file, code);
      writeFileSync(`${work}/round-${round}.ts`, code);
      writeDraftIndex();
      // After the voices are in, a round that changes a line needs that line
      // recorded before it's checked (only new lines are recorded).
      if (stage === "final") voices();
      last = qa(job.id, file, stage);
      if (last.ok && stage === "draft") {
        log(`${job.id}: the script passes; recording voices`);
        status("voicing", round);
        setActivity({
          state: "working",
          what: `Recording voices for "${job.title}"`,
          episode: job.id,
        });
        voices();
        stage = "final";
        last = qa(job.id, file, stage);
      }
      writeFileSync(
        `${work}/qa-round-${round}.json`,
        JSON.stringify({ stage, ...last }, null, 1),
      );
      if (last.ok) {
        // Into the change history, against what was there before.
        restore();
        write(
          job.id,
          "script",
          code,
          "director",
          job.revise ? job.revise.instruction : "Directed from the screenplay",
        );
        writeDraftIndex();
        log(`${job.id}: every check passes after ${round} round(s)`);
        status("ready", round);
        setActivity({ state: "idle", what: `"${job.title}" is ready` });
        return { ok: true, file, rounds: round, problems: [] };
      }
      log(`${job.id}: ${last.problems.length} problem(s), sending them back`);
      status("directing", round, last.problems);
      // Keep the conversation short: the brief, the latest file, and what's wrong with it.
      messages.splice(
        2,
        messages.length - 2,
        { role: "assistant", content: reply },
        { role: "user", content: feedback(last) },
      );
    }
  } catch (e) {
    // Interrupted (a long quota wait, a crash): never leave a half-made
    // script in the project. Put it back as it was, then let the caller decide.
    restore();
    throw e;
  }
  // Out of rounds: put back what was there, or take the draft out of the
  // project (it would break every other check and the studio). The attempts
  // stay in the work folder.
  restore();
  log(
    `${job.id}: still failing after ${config.directorRounds} rounds; ${job.revise ? "the original is back" : `draft moved to ${work}`}`,
  );
  status("failed", config.directorRounds, last.problems);
  setActivity({
    state: "idle",
    what: `"${job.title}" needs help: still failing checks`,
  });
  return {
    ok: false,
    file: `${work}/round-${config.directorRounds}.ts`,
    rounds: config.directorRounds,
    problems: last.problems,
  };
};
