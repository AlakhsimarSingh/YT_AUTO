// What the agents remember: your feedback, as notes with a scope.
//
//   once     this one request only (kept in the change history, not here)
//   episode  every time this agent works on this episode
//   season   every time it works on anything in this season
//   agent    always, on everything it does
//
// Notes live in pipeline/memory/notes.json (kept in git: they're the
// show's style guide as it grows). Every agent reads its notes before it
// writes, in a "Producer's notes" section of its brief.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

export const AGENTS = {
  showrunner: { name: "Showrunner", role: "Plans whole seasons from a public-domain book: the arc, every episode's situation, turn and cliffhanger, the hidden clues.", tier: "smart" },
  writer: { name: "Writer", role: "Writes each episode's screenplay: scenes, dialogue, what we see.", tier: "smart" },
  director: { name: "Director", role: "Turns a screenplay into the episode script: blocking, shots, timing, sound, music.", tier: "smart" },
  critic: { name: "Critic", role: "Reviews plans, screenplays and rendered frames, and sends problems back.", tier: "smart" },
  strategist: { name: "Strategist", role: "Titles, descriptions, tags, thumbnails and each post's time.", tier: "bulk" },
  analyst: { name: "Analyst", role: "Reads the channel's numbers every week and suggests what to change.", tier: "bulk" },
} as const;
export type AgentId = keyof typeof AGENTS;
export const isAgent = (a: unknown): a is AgentId => typeof a === "string" && a in AGENTS;

export type Scope = { kind: "episode"; id: string } | { kind: "season"; id: string } | { kind: "agent" };
export type Note = { id: string; agent: AgentId; scope: Scope; text: string; at: string; by: "you" | "analyst"; active: boolean };

const FILE = "pipeline/memory/notes.json";

export const listNotes = (): Note[] => (existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as Note[]) : []);
const save = (notes: Note[]) => {
  mkdirSync("pipeline/memory", { recursive: true });
  writeFileSync(FILE, `${JSON.stringify(notes, null, 1)}\n`);
};

export const addNote = (agent: AgentId, scope: Scope, text: string, by: Note["by"] = "you"): Note => {
  const note: Note = { id: randomUUID().slice(0, 8), agent, scope, text: text.trim(), at: new Date().toISOString(), by, active: true };
  save([...listNotes(), note]);
  return note;
};
export const updateNote = (id: string, patch: Partial<Pick<Note, "text" | "active" | "scope">>) => {
  const notes = listNotes();
  const n = notes.find((x) => x.id === id);
  if (!n) return null;
  Object.assign(n, patch);
  save(notes);
  return n;
};
export const removeNote = (id: string) => save(listNotes().filter((n) => n.id !== id));

// The notes that apply when `agent` works on this episode / season.
export const notesFor = (agent: AgentId, ctx: { episode?: string; season?: string }) =>
  listNotes().filter(
    (n) =>
      n.active &&
      n.agent === agent &&
      (n.scope.kind === "agent" || (n.scope.kind === "season" && n.scope.id === ctx.season) || (n.scope.kind === "episode" && n.scope.id === ctx.episode)),
  );

// The brief section every agent gets. Narrower notes win over broader ones.
export const notesSection = (agent: AgentId, ctx: { episode?: string; season?: string }) => {
  const notes = notesFor(agent, ctx);
  if (!notes.length) return "";
  const order = { agent: 0, season: 1, episode: 2 };
  const label = { agent: "Always", season: "This season", episode: "This episode" };
  return [
    "",
    "# Producer's notes (follow these; where two disagree, the narrower one wins)",
    ...notes.sort((a, b) => order[a.scope.kind] - order[b.scope.kind]).map((n) => `- [${label[n.scope.kind]}] ${n.text}`),
  ].join("\n");
};
