// Reading a season plan: its episode table becomes the list of episodes the
// pipeline will make, in order. The plan stays the one source of truth, so
// editing the table (by hand or by the Showrunner) changes what gets made.
//
// The table's first two columns are always "Ep" and "Title". A "Sets"
// column (newer plans) says where each episode happens.

import { existsSync } from "node:fs";
import { read, type Season } from "./artifacts";

export type PlannedEpisode = {
  season: string;
  n: number; // episode number within the season (Season 1 counts from 0)
  title: string;
  id: string;
  row: Record<string, string>; // every column, by its header
  next: { n: number; title: string } | null;
};

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

// The first markdown table whose header starts "Ep | Title".
export const episodeTable = (plan: string) => {
  const lines = plan.replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((l) => /^\|\s*Ep\s*\|\s*Title\s*\|/i.test(l));
  if (at < 0) return [];
  const head = cells(lines[at]);
  const rows: Record<string, string>[] = [];
  for (const l of lines.slice(at + 2)) {
    if (!l.trim().startsWith("|")) break;
    const c = cells(l);
    rows.push(Object.fromEntries(head.map((h, i) => [h, c[i] ?? ""])));
  }
  return rows;
};

const pascal = (title: string) =>
  title
    .replace(/[’']/g, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("");

// Season 1 keeps its ids (Ep04-TheOffer); later seasons say which season (S2E01-...).
export const episodeId = (season: Season, n: number, title: string) =>
  season.number === 1 ? `Ep${String(n).padStart(2, "0")}-${pascal(title)}` : `S${season.number}E${String(n).padStart(2, "0")}-${pascal(title)}`;

// The number in an id: Ep03-Stolen -> 3, S2E01-Arrival -> 1.
export const numberOf = (id: string) => {
  const m = id.match(/^(?:S\d+E|Ep)(\d+)-/);
  return m ? Number(m[1]) : null;
};

export const plannedEpisodes = (season: Season): PlannedEpisode[] => {
  const plan = read(season.id, "plan");
  if (!plan) return [];
  const rows = episodeTable(plan)
    .map((row) => ({ row, n: Number(String(row.Ep).replace(/[^\d]/g, "")), title: String(row.Title).replace(/[*_"]/g, "").trim() }))
    .filter((r) => Number.isFinite(r.n) && r.title);
  return rows.map((r, i) => {
    // An episode already made keeps its id, even if the plan retitles it.
    const made = season.episodes.find((e) => numberOf(e) === r.n);
    return {
      season: season.id,
      n: r.n,
      title: r.title,
      id: made ?? episodeId(season, r.n, r.title),
      row: r.row,
      next: rows[i + 1] ? { n: rows[i + 1].n, title: rows[i + 1].title } : null,
    };
  });
};

// The clue for an episode, from the plan's "hidden clues" table (if it has one).
export const clueFor = (plan: string, n: number) => {
  const lines = plan.replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((l) => /^\|\s*Ep\s*\|\s*The clue\s*\|/i.test(l));
  if (at < 0) return null;
  for (const l of lines.slice(at + 2)) {
    if (!l.trim().startsWith("|")) break;
    const c = cells(l);
    if (Number(c[0]) === n) return `${c[1]} (${c[2] ?? ""})`;
  }
  return null;
};

export const hasPlan = (season: Season) => existsSync(`seasons/${season.id}/plan.md`);
