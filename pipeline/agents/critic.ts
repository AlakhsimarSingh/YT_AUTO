// The Critic: reads a season plan or a screenplay before anyone builds on
// it, and sends back what's wrong. Two halves:
//   lint     free and exact, in code: the parts every episode needs, sets
//            and people that actually exist, lines a tired viewer can follow
//   review   the model (Gemma, the large free budget) reading it as an
//            editor would, against the show's rules and your notes
// Lint problems must be fixed. Review problems are sent back to the writer
// a limited number of times (taste can argue forever).

import { CAST_NOTES, LOCATION_IDS, OFFSCREEN, speakerId } from "../catalog";
import type { Llm } from "../llm";
import { notesSection } from "../memory";
import { episodeTable } from "../plan";

// missing: sets or people the screenplay uses that don't exist yet. If the
// Writer can't write around them, the episode waits for them to be built
// (it isn't a failure: a person builds them, then the pipeline carries on).
export type Critique = { ok: boolean; problems: string[]; needsBuilding: string[]; missing?: string[] };

const field = (doc: string, name: string) => {
  const m = doc.match(new RegExp(`\\*\\*${name}[^*]*:\\*\\*\\s*(.+)`, "i"));
  return m ? m[1].trim() : null;
};

const listOf = (v: string | null) =>
  (v ?? "")
    .split(/[,;]| and /)
    .map((s) => s.replace(/[*_`.]/g, "").trim())
    .filter(Boolean);

const nothing = (v: string | null) => !v || /^(none|nothing|n\/a|-|no)\b/i.test(v.trim());

// --- screenplays ----------------------------------------------------------------------------------
export const dialogueLines = (doc: string) =>
  doc
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.match(/^\*\*([A-Z][A-Z .'-]+?)\*\*\s*(?:\*\([^)]*\)\*)?\s*:\s*(.+)$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ speaker: m[1].trim(), text: m[2].replace(/\*\([^)]*\)\*/g, "").replace(/\[(beat|pause)\]/gi, "").trim() }));

export const lintScreenplay = (doc: string): Critique => {
  const problems: string[] = [];
  const missing: string[] = [];
  for (const f of ["Situation", "Turn", "Line that lands", "Arc beat", "Cliffhanger", "Sets"]) if (!field(doc, f)) problems.push(`The header has no **${f}:** line.`);
  const sets = listOf(field(doc, "Sets"));
  for (const s of sets) if (!LOCATION_IDS.includes(s.toLowerCase())) missing.push(`the set "${s}"`), problems.push(`"${s}" isn't a set we have. Sets: ${LOCATION_IDS.join(", ")}. Move the scene to one of them, or put what's missing on a **Needs building:** line.`);
  if (!/^\*\*(EXT|INT)\./m.test(doc)) problems.push("No scene heading (like **EXT. VILLAGE SQUARE: GOLDEN HOUR**).");
  const lines = dialogueLines(doc);
  if (lines.length < 8) problems.push(`Only ${lines.length} lines of dialogue were found. Write each as **NAME**: words (or **NAME** *(direction)*: words).`);
  const unknown = [...new Set(lines.map((l) => l.speaker).filter((s) => !speakerId(s)))];
  for (const u of unknown) missing.push(`"${u}" (a person, or a voice)`), problems.push(`"${u}" speaks, but there's nobody by that name. The cast: ${Object.keys(CAST_NOTES).join(", ")}${OFFSCREEN.length ? `; heard on a phone only: ${OFFSCREEN.join(", ")}` : ""}. Give the line to someone who exists, or put the new person on a **Needs building:** line.`);
  for (const l of lines) {
    const w = l.text.split(/\s+/).length;
    if (w > 28) problems.push(`${l.speaker}'s line "${l.text.slice(0, 60)}..." is ${w} words. Split it: one thought per line.`);
  }
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0);
  if (lines.length >= 8 && (words < 70 || words > 260)) problems.push(`${words} words of dialogue: an episode of about a minute needs roughly 110 to 200.`);
  const nb = field(doc, "Needs building");
  return { ok: problems.length === 0, problems, needsBuilding: nothing(nb) ? [] : listOf(nb), missing };
};

// --- season plans ------------------------------------------------------------------------------------
export const lintPlan = (doc: string): Critique => {
  const problems: string[] = [];
  const needsBuilding: string[] = [];
  if (!/^# Season \d+: .+/m.test(doc)) problems.push('The plan must start with "# Season <number>: <title>".');
  if (!/\*\*Arc:\*\*/.test(doc)) problems.push("There's no **Arc:** paragraph.");
  const rows = episodeTable(doc);
  if (!rows.length) problems.push('No episode table (its header must start "| Ep | Title |").');
  else {
    const need = ["Source beat", "The situation", "The turn", "Arc beat", "Sets"];
    for (const c of need) if (!(c in rows[0])) problems.push(`The episode table has no "${c}" column.`);
    if (rows.length < 8 || rows.length > 16) problems.push(`${rows.length} episodes: a season is 8 to 16.`);
    const nums = rows.map((r) => Number(String(r.Ep).replace(/[^\d]/g, "")));
    if (nums.some((n, i) => i > 0 && n !== nums[i - 1] + 1)) problems.push("Episode numbers must count up by one.");
    const titles = rows.map((r) => r.Title.toLowerCase());
    if (new Set(titles).size !== titles.length) problems.push("Two episodes have the same title.");
    for (const r of rows) {
      for (const s of listOf(r.Sets ?? "")) {
        const m = s.match(/^new\s*:?\s*(.+)/i);
        if (m) needsBuilding.push(`Ep ${r.Ep}: ${m[1]}`);
        else if (!LOCATION_IDS.includes(s.toLowerCase())) problems.push(`Ep ${r.Ep} is set in "${s}", which isn't a set we have (${LOCATION_IDS.join(", ")}). Use one, or write "NEW: <what>" if it truly needs a new one.`);
      }
    }
  }
  return { ok: problems.length === 0, problems, needsBuilding };
};

// --- the editor's read -----------------------------------------------------------------------------
const CHECKLIST = {
  screenplay: [
    "A stranger understands the situation in the first five seconds, from what's seen and said (they may never have seen another episode).",
    "Something is heard or happens in the first second. No slow open.",
    "The turn comes by the middle and changes what we thought was going on.",
    "The line that lands is short, plain and true, and comes after the turn.",
    "It ends on a question (a cliffhanger), not an answer. No moral.",
    "Every line is something a real, tired person would say: everyday words, contractions, full sentences a first-time viewer can follow. No exposition to the audience.",
    "Every character sounds like themselves (the cast notes). Every adult is competent.",
    "The hidden clue is there and is never pointed at: no look, no line, no close-up on it.",
    "It does what this episode's row in the season plan says, and follows from the episodes before it.",
    "It gives nothing away early: anything the brief lists under \"Later in the season\" must not be revealed, confirmed or explained here (a hint is fine if this episode's row asks for one). This matters most: a spoiled reveal can't be taken back.",
  ],
  plan: [
    "The arc is a story about the show's themes (pride, money, love unsaid, staying or leaving), told through Willowmere's people.",
    "Each episode works on its own for a stranger, and moves the season on for followers: a relatable situation, a turn, an arc beat.",
    "The book's best-known moments are there, retold in plain words, never quoted at length.",
    "Episodes escalate: the stakes rise, and the reveals are spaced out, with the biggest late.",
    "It's still Willowmere: the village and its people, no villains, no magic. It continues what earlier seasons established.",
    "Episodes use the sets we have; a new set only where a beat truly can't work without it.",
  ],
};

export const review = async (kind: "screenplay" | "plan", doc: string, brief: string, llm: Pick<Llm, "json">, scope: { episode?: string; season?: string }) => {
  const system = [
    `You are the Critic of Willowmere, a grown-up village drama told in one-minute vertical episodes. You review a ${kind === "plan" ? "season plan" : "screenplay"} before it's made.`,
    "Be specific and useful: each problem names the exact moment and says how to fix it. Only real problems that would make the episode worse for a viewer; not matters of taste, and not things that are already fine. At most 5.",
    'Reply with JSON only: {"verdict": "pass" | "revise", "problems": ["..."]}. "pass" when nothing important is wrong.',
    "",
    "Check:",
    ...CHECKLIST[kind].map((c) => `- ${c}`),
    notesSection("critic", scope),
  ].join("\n");
  return llm.json(
    "bulk",
    [
      { role: "system", content: system },
      { role: "user", content: `${brief}\n\n# The ${kind === "plan" ? "season plan" : "screenplay"} to review\n${doc}` },
    ],
    (v) => {
      const o = v as { verdict?: string; problems?: unknown };
      if (o.verdict !== "pass" && o.verdict !== "revise") throw new Error('verdict must be "pass" or "revise"');
      const problems = Array.isArray(o.problems) ? o.problems.map(String).filter(Boolean).slice(0, 5) : [];
      return { ok: o.verdict === "pass" || problems.length === 0, problems };
    },
    { purpose: `critic ${kind} ${scope.episode ?? scope.season ?? ""}`.trim() },
  );
};
