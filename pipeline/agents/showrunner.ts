// The Showrunner: a public-domain book in, a season of Willowmere out.
//
//   1. The book is read in pieces by Gemma (the large free budget): what
//      happens, who, the moments worth retelling. Saved piece by piece in
//      seasons/<id>/digest/, so a restart carries on where it stopped.
//   2. Gemini plans the season from that digest: the book's story retold in
//      Willowmere, with its people and sets, continuing earlier seasons.
//   3. The Critic checks the plan (lint, then an editor's read); the
//      Showrunner revises.
// The plan is saved through the change history, like everything else, and
// can be edited or rewritten from the dashboard before episodes are written.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { listSeasons, read as readArtifact, saveSeason, write, type Season } from "../artifacts";
import { chunks, fetchBook, type Book } from "../books";
import { storyCatalog } from "../catalog";
import type { Llm, Message } from "../llm";
import { notesSection } from "../memory";
import { logEvent, setActivity } from "../state";
import { lintPlan, review } from "./critic";
import { extractDoc, file, world } from "./writers";

// --- 1. reading the book -----------------------------------------------------------------------------
export const digestBook = async (book: Book, dir: string, llm: Pick<Llm, "chat">) => {
  const text = await fetchBook(book, dir);
  const parts = chunks(text);
  mkdirSync(`${dir}/digest`, { recursive: true });
  for (let i = 0; i < parts.length; i++) {
    const out = `${dir}/digest/${String(i + 1).padStart(3, "0")}.md`;
    if (existsSync(out)) continue;
    setActivity({ state: "working", what: `The Showrunner is reading ${book.title}: part ${i + 1} of ${parts.length}` });
    const reply = await llm.chat(
      "bulk",
      [
        {
          role: "system",
          content:
            "You summarise one part of a novel for a screenwriter who will adapt it. Plain prose and short lists, 250-400 words: what happens, in order; who appears (one line each: who they are, what they want, what they hide); the moments worth retelling, and the best lines (very short quotes only); the feelings underneath. No opinions about the book.",
        },
        { role: "user", content: `${book.title} by ${book.author}, part ${i + 1} of ${parts.length}:\n\n${parts[i]}` },
      ],
      { temperature: 0.3, purpose: `showrunner reads ${book.title} ${i + 1}/${parts.length}` },
    );
    writeFileSync(out, `## Part ${i + 1} of ${parts.length}\n\n${reply.trim()}\n`);
  }
  const digest = readdirSync(`${dir}/digest`)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => readFileSync(`${dir}/digest/${f}`, "utf8"))
    .join("\n");
  writeFileSync(`${dir}/digest.md`, `# ${book.title}, by ${book.author}: what happens\n\n${digest}`);
  return digest;
};

// --- 2 and 3. planning the season ---------------------------------------------------------------------------
const MAX_REVISIONS = 2;

const canon = (except: string) =>
  listSeasons()
    .filter((s) => s.id !== except)
    .map((s) => {
      const plan = readArtifact(s.id, "plan") ?? "";
      const arc = plan.match(/\*\*Arc:\*\*[^\n]+/)?.[0] ?? "";
      const table = plan.match(/\| Ep \| Title[\s\S]*?\n\n/)?.[0] ?? "";
      return `## Season ${s.number}: ${s.title} (from ${s.books.join("; ")})\n${arc}\n\n${table}`;
    })
    .join("\n\n");

export const planSeason = async (book: Book, seasonId: string, llm: Pick<Llm, "chat" | "json">) => {
  const dir = `seasons/${seasonId}`;
  const number = Number(seasonId.match(/^s(\d+)/)?.[1] ?? 0);
  const existing = listSeasons().find((s) => s.id === seasonId);
  const season: Season = existing ?? { id: seasonId, title: book.title, number, books: [`${book.title} (${book.author})`], episodes: [], source: { gutenberg: book.gutenberg, title: book.title, author: book.author } };
  saveSeason(season);
  logEvent("info", `The Showrunner started Season ${number} from ${book.title} (${book.author})`, { id: seasonId });

  const digest = await digestBook(book, dir, llm);
  setActivity({ state: "working", what: `The Showrunner is planning Season ${number} from ${book.title}` });

  const system = [
    "You are the Showrunner of Willowmere, a village drama where every season is one of the village's tales, adapted from a public-domain book. You plan a whole new season from a book.",
    "Retell the book's story in Willowmere, today, with Willowmere's people: map the book's characters onto our cast (a character can take on a different role from earlier seasons, as long as it stays true to who they are). Keep the book's spine and its best-known moments, retold in plain words; never quote at length.",
    "It continues what earlier seasons established (below): what happened in them still happened.",
    "10 to 14 episodes. Each one works on its own for a stranger (a relatable situation, a turn, an arc beat) and moves the season on for followers. Reveals are spaced out, with the biggest late. Episode 1 must work as a way in for someone who has never seen the show.",
    "Use the sets we have. If a beat truly can't work without a new one, write NEW: <what> in its Sets cell; keep these to a minimum (each has to be built by hand).",
    "",
    "Format (like Season 1's plan, below):",
    '- "# Season <number>: <title>", then **Arc:** (one paragraph), then **Source:** (the book, and what we take from it).',
    '- The episode table with exactly these columns: | Ep | Title | Source beat | The situation | The turn | Arc beat | Sets |. Number episodes from 1.',
    '- "## The hidden clues": a running clue that pays off late, one per episode, never pointed at: | Ep | The clue | Where to look |',
    "Reply with the whole plan in one ```markdown block.",
    "",
    world(),
    "",
    storyCatalog(),
    "",
    "# Earlier seasons (canon)",
    canon(seasonId),
    "",
    "# Season 1's plan (for the format)",
    file("seasons/s1-thirty-days/plan.md"),
    notesSection("showrunner", { season: seasonId }),
  ].join("\n");
  const brief = `Plan Season ${number} of Willowmere from ${book.title} by ${book.author}.\n\n# The book, part by part\n${digest}`;
  const convo: Message[] = [
    { role: "system", content: system },
    { role: "user", content: brief },
  ];
  let doc = extractDoc(await llm.chat("smart", convo, { temperature: 0.8, purpose: `showrunner plans ${seasonId}` }));
  let reviews = 0;
  for (let round = 1; ; round++) {
    const lint = lintPlan(doc);
    let problems = lint.problems;
    if (lint.ok && reviews < MAX_REVISIONS) {
      const r = await review("plan", doc, `The season is adapted from ${book.title} by ${book.author}.\n\n${storyCatalog()}`, llm, { season: seasonId });
      reviews++;
      problems = r.ok ? [] : r.problems;
    }
    if (!problems.length || round > MAX_REVISIONS + 1) {
      write(seasonId, "plan", doc, "showrunner", `First plan, from ${book.title}${problems.length ? ` (the Critic still has notes: ${problems[0]})` : ""}`);
      const title = doc.match(/^# Season \d+: (.+)$/m)?.[1]?.trim() ?? book.title;
      saveSeason({ ...(listSeasons().find((s) => s.id === seasonId) ?? season), title });
      const needs = lint.needsBuilding;
      logEvent(
        lint.ok ? "info" : "error",
        lint.ok
          ? `Season ${number}, "${title}", is planned (${round} draft${round > 1 ? "s" : ""}).${needs.length ? ` It needs building first: ${needs.join("; ")}.` : ""}`
          : `Season ${number}'s plan still has problems: ${lint.problems.slice(0, 2).join(" · ")}. Edit it, or ask the Showrunner.`,
        { id: seasonId },
      );
      setActivity({ state: "idle", what: `Season ${number} planned` });
      return { ok: lint.ok, needsBuilding: needs, problems, rounds: round };
    }
    convo.push({ role: "assistant", content: `\`\`\`markdown\n${doc}\`\`\`` }, { role: "user", content: `The Critic sent it back:\n${problems.map((x) => `- ${x}`).join("\n")}\n\nFix these, keep everything else, and reply with the whole plan again.` });
    doc = extractDoc(await llm.chat("smart", convo, { temperature: 0.6, purpose: `showrunner ${seasonId} revision ${round}` }));
  }
};
