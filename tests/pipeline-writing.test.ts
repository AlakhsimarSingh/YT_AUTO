import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dialogueLines, lintPlan, lintScreenplay } from "../pipeline/agents/critic";
import { chunks, isFreeEverywhere, SHORTLIST, stripGutenberg } from "../pipeline/books";
import { speakerId } from "../pipeline/catalog";
import { clueFor, episodeId, episodeTable, numberOf } from "../pipeline/plan";

// Phase 3's free, exact half: reading plans, checking screenplays before
// any model sees them, and the books the seasons come from.

const ep03 = readFileSync("docs/episodes/ep03-stolen.md", "utf8").replace(/\r\n/g, "\n");
const withSets = (doc: string, sets = "square", needs = "none") => doc.replace("- **Length:**", `- **Sets:** ${sets}\n- **Needs building:** ${needs}\n- **Length:**`);
const s1 = readFileSync("seasons/s1-thirty-days/plan.md", "utf8");

describe("season plans", () => {
  it("reads Season 1's episode table: 14 episodes, in order, with their ids", () => {
    const rows = episodeTable(s1);
    expect(rows).toHaveLength(14);
    expect(rows[4].Title).toBe("The Offer");
    expect(rows[4]["The turn"]).toContain("letterhead");
    const season = { id: "s1", title: "", number: 1, books: [], episodes: [] };
    expect(episodeId(season, 4, "The Offer")).toBe("Ep04-TheOffer");
    expect(episodeId(season, 12, "What He Didn't Say")).toBe("Ep12-WhatHeDidntSay");
    expect(episodeId({ ...season, number: 2 }, 1, "A Child at the Door")).toBe("S2E01-AChildAtTheDoor");
    expect(numberOf("Ep03-Stolen")).toBe(3);
    expect(numberOf("S2E11-Home")).toBe(11);
  });

  it("finds an episode's hidden clue", () => {
    expect(clueFor(s1, 3)).toContain("9:40");
    expect(clueFor(s1, 9)).toBeNull();
  });

  it("a new plan must say where each episode happens, using sets that exist", () => {
    expect(lintPlan(s1).problems.join(" ")).toContain('"Sets" column');
    const table = (sets: string[]) =>
      [
        "# Season 2: Test",
        "**Arc:** x",
        "| Ep | Title | Source beat | The situation | The turn | Arc beat | Sets |",
        "|---|---|---|---|---|---|---|",
        ...sets.map((s, i) => `| ${i + 1} | T${i} | b | s | t | a | ${s} |`),
      ].join("\n");
    expect(lintPlan(table(Array(10).fill("square, kitchen"))).ok).toBe(true);
    const bad = lintPlan(table([...Array(9).fill("square"), "the moon"]));
    expect(bad.problems.join(" ")).toContain('"the moon"');
    const needs = lintPlan(table([...Array(9).fill("square"), "garden, NEW: the willow bridge"]));
    expect(needs.ok).toBe(true);
    expect(needs.needsBuilding).toEqual(["Ep 10: the willow bridge"]);
    expect(lintPlan(table(Array(4).fill("square"))).problems.join(" ")).toContain("8 to 16");
  });
});

describe("screenplays are checked before any model reads them", () => {
  it("Episode 3, with its sets, passes", () => {
    const r = lintScreenplay(withSets(ep03));
    expect(r.problems).toEqual([]);
    expect(r.needsBuilding).toEqual([]);
    expect(dialogueLines(ep03).length).toBeGreaterThan(15);
  });

  it("knows who's speaking", () => {
    expect(speakerId("JULIAN HOLLINS")).toBe("hollins");
    expect(speakerId("MAYOR BRAMBLE")).toBe("mayor");
    expect(speakerId("OLD TOBIN")).toBe("tobin");
    expect(speakerId("GRAN")).toBe("gran");
    expect(speakerId("ROWAN'S DAD")).toBeNull(); // somebody else: has to be built first
    expect(speakerId("MRS PATEL")).toBeNull();
  });

  it("catches a set we don't have, a person we don't have, and a missing part", () => {
    const r = lintScreenplay(withSets(ep03, "square, lantern hill").replace("**MIRA** *(gently)*:", "**MRS PATEL** *(gently)*:").replace(/- \*\*Cliffhanger:\*\*.*\n/, ""));
    const all = r.problems.join("\n");
    expect(all).toContain('"lantern hill" isn\'t a set');
    expect(all).toContain('"MRS PATEL" speaks');
    expect(all).toContain("**Cliffhanger:**");
  });

  it("catches a line too long to follow", () => {
    const long = Array(32).fill("word").join(" ");
    expect(lintScreenplay(withSets(ep03).replace("**JUNE**: Butter's gone up again.", `**JUNE**: ${long}`)).problems.join(" ")).toContain("32 words");
  });

  it("reads what has to be built first", () => {
    expect(lintScreenplay(withSets(ep03, "square", "the willow bridge set; Rowan's father")).needsBuilding).toEqual(["the willow bridge set", "Rowan's father"]);
  });
});

describe("books", () => {
  it("every book on the shortlist is public domain everywhere", () => {
    for (const b of SHORTLIST) expect(isFreeEverywhere(b, 2026), b.title).toBe(true);
    expect(isFreeEverywhere({ gutenberg: 0, title: "x", author: "y", died: 1960, why: "" }, 2026)).toBe(false);
    expect(new Set(SHORTLIST.map((b) => b.gutenberg)).size).toBe(SHORTLIST.length);
  });

  it("strips Project Gutenberg's header and licence, and cuts the text at paragraphs", () => {
    const raw = "The Project Gutenberg eBook of X\r\nTitle: X\r\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\r\nChapter 1\r\n\r\nIt began.\r\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\r\nLicence...";
    expect(stripGutenberg(raw)).toBe("Chapter 1\n\nIt began.");
    const text = Array.from({ length: 30 }, (_, i) => `Paragraph ${i} ${"word ".repeat(400)}`).join("\n\n");
    const parts = chunks(text, 5000);
    expect(parts.length).toBe(3);
    expect(parts.join("\n\n")).toBe(text);
  });
});

describe("a missing set or person means build it, not failure", () => {
  it("lint lists what's missing separately", () => {
    const r = lintScreenplay(withSets(ep03, "square, the moon").replace("**MIRA** *(gently)*:", "**MRS PATEL** *(gently)*:"));
    expect(r.missing).toEqual(['the set "the moon"', '"MRS PATEL" (a person, or a voice)']);
    expect(r.problems.length).toBe(2);
  });
});
