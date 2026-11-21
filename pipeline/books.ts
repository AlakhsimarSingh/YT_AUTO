// The books Willowmere's tales are adapted from: famous, public domain
// everywhere (every author died more than 70 years ago, so the books are free
// to adapt in the US, the UK, the EU and India alike), and about the
// show's themes. Each id below was checked against Project Gutenberg's text.
//
// The pipeline only uses books from this list. To add one, add it here (by
// hand, or ask Claude Code), with the author's death year.
//
// Texts come from Project Gutenberg's official mirror (gutenberg.org itself
// refuses many automated downloads), once, into seasons/<id>/book.txt.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { listSeasons } from "./artifacts";

export type Book = { gutenberg: number; title: string; author: string; died: number; why: string };

export const SHORTLIST: Book[] = [
  { gutenberg: 550, title: "Silas Marner", author: "George Eliot", died: 1880, why: "A bitter, robbed recluse is saved by a child who toddles into his cottage. A village that judges, then takes in" },
  { gutenberg: 107, title: "Far from the Madding Crowd", author: "Thomas Hardy", died: 1928, why: "An independent woman inherits a farm; three men, three kinds of love; a village watching" },
  { gutenberg: 2662, title: "Under the Greenwood Tree", author: "Thomas Hardy", died: 1928, why: "The village choir is being replaced, and the new schoolteacher has three admirers. Hardy's gentlest book" },
  { gutenberg: 4276, title: "North and South", author: "Elizabeth Gaskell", died: 1865, why: "Pride on both sides: a proud newcomer and a proud mill owner, money trouble, a town in conflict" },
  { gutenberg: 4274, title: "Wives and Daughters", author: "Elizabeth Gaskell", died: 1865, why: "A widowed doctor remarries; a stepmother who means well and lies; small-town gossip and a secret engagement" },
  { gutenberg: 158, title: "Emma", author: "Jane Austen", died: 1817, why: "A matchmaker who can't see her own heart; the village's small social world; kindness to the poor" },
  { gutenberg: 1342, title: "Pride and Prejudice", author: "Jane Austen", died: 1817, why: "First impressions and pride; a family with money worries; the best-known love story in English" },
  { gutenberg: 161, title: "Sense and Sensibility", author: "Jane Austen", died: 1817, why: "Two sisters lose their home and their money; one hides her heartbreak, one can't" },
  { gutenberg: 145, title: "Middlemarch", author: "George Eliot", died: 1880, why: "A whole town's lives and marriages; idealism against money; a doctor in debt; a will with a sting" },
  { gutenberg: 6688, title: "The Mill on the Floss", author: "George Eliot", died: 1880, why: "A family mill lost to debt and pride; a brother and sister; a river and a flood" },
  { gutenberg: 46, title: "A Christmas Carol", author: "Charles Dickens", died: 1870, why: "A miser is shown his past, present and future. A winter season" },
  { gutenberg: 1400, title: "Great Expectations", author: "Charles Dickens", died: 1870, why: "A boy with a secret benefactor; a jilted woman who stopped her clocks; who really helped you" },
  { gutenberg: 766, title: "David Copperfield", author: "Charles Dickens", died: 1870, why: "Growing up through debt, cruelty and kindness; Mr Micawber's 'something will turn up'" },
  { gutenberg: 514, title: "Little Women", author: "Louisa May Alcott", died: 1888, why: "Four sisters, little money, a father away; growing up and growing apart" },
  { gutenberg: 113, title: "The Secret Garden", author: "Frances Hodgson Burnett", died: 1924, why: "A locked garden, a hidden boy, a house of grief that comes back to life" },
  { gutenberg: 45, title: "Anne of Green Gables", author: "L. M. Montgomery", died: 1942, why: "An orphan sent by mistake to two older siblings who wanted a boy. A village won over" },
  { gutenberg: 1260, title: "Jane Eyre", author: "Charlotte Brontë", died: 1855, why: "A poor, plain, proud governess; a house with a secret; leaving the one you love because it's right" },
  { gutenberg: 289, title: "The Wind in the Willows", author: "Kenneth Grahame", died: 1932, why: "Friends by a river; a reckless neighbour who loses his house and is helped home" },
  { gutenberg: 394, title: "Cranford", author: "Elizabeth Gaskell", died: 1865, why: "Season 1's backbone: proud, poor, kind" },
  { gutenberg: 105, title: "Persuasion", author: "Jane Austen", died: 1817, why: "Season 1's heart: love given up, a second chance" },
];

// Public domain worldwide: the author died more than 70 years before this year.
export const isFreeEverywhere = (b: Book, year = new Date().getFullYear()) => b.died < year - 70;

export const findBook = (gutenberg: number) => SHORTLIST.find((b) => b.gutenberg === gutenberg) ?? null;

// Books already used by a season (by title, as in season.json "books").
export const usedBooks = () => {
  const used = new Set<number>();
  for (const s of listSeasons()) {
    if (s.source?.gutenberg) used.add(s.source.gutenberg);
    for (const t of s.books) for (const b of SHORTLIST) if (t.toLowerCase().startsWith(b.title.toLowerCase())) used.add(b.gutenberg);
  }
  return used;
};

// A new season's id: s2-silas-marner.
export const newSeasonId = (book: Book) =>
  `s${Math.max(0, ...listSeasons().map((s) => s.number)) + 1}-${book.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;

export const nextBook = () => SHORTLIST.find((b) => !usedBooks().has(b.gutenberg) && isFreeEverywhere(b)) ?? null;

// The book's text, without Project Gutenberg's header and licence.
export const stripGutenberg = (raw: string) => {
  const text = raw.replace(/\r\n/g, "\n");
  const start = text.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
  const end = text.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
  const body = text.slice(start >= 0 ? text.indexOf("\n", start) + 1 : 0, end >= 0 ? end : undefined);
  return body.replace(/\n{4,}/g, "\n\n\n").trim();
};

const MIRROR = (id: number) => `https://gutenberg.pglaf.org/cache/epub/${id}/pg${id}.txt`;

export const fetchBook = async (book: Book, into: string) => {
  if (!isFreeEverywhere(book)) throw new Error(`${book.title} isn't public domain everywhere yet (${book.author} died ${book.died})`);
  const file = `${into}/book.txt`;
  if (existsSync(file)) return readFileSync(file, "utf8");
  const res = await fetch(MIRROR(book.gutenberg), { headers: { "user-agent": "willowmere-pipeline/1.0" } });
  if (!res.ok) throw new Error(`Couldn't download ${book.title} from Project Gutenberg's mirror: ${res.status}`);
  const raw = await res.text();
  // Make sure it's the book we meant (an id typo would adapt the wrong one).
  const title = raw.match(/^Title:\s*(.+)$/m)?.[1] ?? "";
  if (!title.toLowerCase().includes(book.title.toLowerCase().split(":")[0])) throw new Error(`Gutenberg #${book.gutenberg} is "${title}", not ${book.title}`);
  const text = stripGutenberg(raw);
  mkdirSync(into, { recursive: true });
  writeFileSync(file, text);
  return text;
};

// Pieces small enough for the free Gemma tier (about 15,000 tokens a minute),
// cut at paragraph breaks.
export const chunks = (text: string, words = 5000) => {
  const paras = text.split(/\n\s*\n/);
  const out: string[] = [];
  let cur: string[] = [];
  let n = 0;
  for (const p of paras) {
    const w = p.split(/\s+/).length;
    if (n + w > words && cur.length) {
      out.push(cur.join("\n\n"));
      cur = [];
      n = 0;
    }
    cur.push(p);
    n += w;
  }
  if (cur.length) out.push(cur.join("\n\n"));
  return out;
};
