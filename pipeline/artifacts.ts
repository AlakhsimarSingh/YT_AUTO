// Where each piece of an episode or season lives, and every change to it.
//
//   season plan    seasons/<id>/plan.md                       (the Showrunner's)
//   screenplay     docs/episodes/<slug>.md (hand-made)        (the Writer's)
//                  pipeline/work/<id>/screenplay.md (pipeline)
//   script         src/episodes/<slug>.ts (hand-made)         (the Director's)
//                  src/episodes/drafts/<slug>.ts (pipeline)
//
// Every save (by you or by an agent) keeps the version it replaced in
// pipeline/history/<owner>/, with who changed it and why, so anything can be
// compared or put back.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { draftFile } from "./drafts";

export type Kind = "plan" | "screenplay" | "script";
export type Author = "you" | "showrunner" | "writer" | "director";
export type Revision = { n: number; kind: Kind; at: string; by: Author; why: string; file: string };

const slug = (id: string) => id.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

// --- seasons -------------------------------------------------------------------------
export type Season = { id: string; title: string; number: number; books: string[]; episodes: string[]; source?: { gutenberg: number; title: string; author: string } };
export const saveSeason = (s: Season) => {
  mkdirSync(`seasons/${s.id}`, { recursive: true });
  writeFileSync(`seasons/${s.id}/season.json`, `${JSON.stringify(s, null, 1)}\n`);
};
export const listSeasons = (): Season[] =>
  existsSync("seasons")
    ? readdirSync("seasons")
        .filter((d) => existsSync(`seasons/${d}/season.json`))
        .map((d) => JSON.parse(readFileSync(`seasons/${d}/season.json`, "utf8")) as Season)
        .sort((a, b) => a.number - b.number)
    : [];
export const seasonOf = (episode: string) => listSeasons().find((s) => s.episodes.includes(episode));

// --- where things are ----------------------------------------------------------------------
export const pathOf = (owner: string, kind: Kind): string => {
  if (kind === "plan") return `seasons/${owner}/plan.md`;
  const handScript = `src/episodes/${slug(owner)}.ts`;
  const handMade = existsSync(handScript);
  if (kind === "script") return handMade ? handScript : draftFile(owner);
  return handMade ? `docs/episodes/${slug(owner)}.md` : `pipeline/work/${owner}/screenplay.md`;
};
export const isHandMade = (episode: string) => existsSync(`src/episodes/${slug(episode)}.ts`);

export const read = (owner: string, kind: Kind) => {
  const p = pathOf(owner, kind);
  return existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null;
};

// --- history -------------------------------------------------------------------------------
const histDir = (owner: string) => `pipeline/history/${owner}`;
export const history = (owner: string): Revision[] => {
  const f = `${histDir(owner)}/index.json`;
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Revision[]) : [];
};

// Save new content, keeping what it replaces. Returns the revision recorded.
export const write = (owner: string, kind: Kind, content: string, by: Author, why: string): Revision | null => {
  const p = pathOf(owner, kind);
  const before = existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null;
  const text = content.replace(/\r\n/g, "\n");
  if (before === text) return null;
  mkdirSync(histDir(owner), { recursive: true });
  const revs = history(owner);
  const n = (revs[revs.length - 1]?.n ?? 0) + 1;
  const ext = kind === "script" ? "ts" : "md";
  // Keep the old version (the first save also records the original).
  const file = `${histDir(owner)}/${n}-${kind}-before.${ext}`;
  if (before !== null) writeFileSync(file, before);
  const rev: Revision = { n, kind, at: new Date().toISOString(), by, why, file: before !== null ? file : "" };
  writeFileSync(`${histDir(owner)}/index.json`, JSON.stringify([...revs, rev], null, 1));
  mkdirSync(p.replace(/\/[^/]+$/, ""), { recursive: true });
  writeFileSync(p, text);
  return rev;
};

// The version a revision replaced.
export const before = (owner: string, n: number) => {
  const r = history(owner).find((x) => x.n === n);
  return r?.file && existsSync(r.file) ? { rev: r, content: readFileSync(r.file, "utf8") } : null;
};
