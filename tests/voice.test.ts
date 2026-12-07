import { describe, expect, it } from "vitest";
import type { SpokenWord } from "../src/audio/voices";
import { pauseCuts } from "../scripts/pauses";
import { wordErrors } from "../scripts/wordcheck";

const SR = 16000;

// A fake take: a tone wherever there's sound, silence between.
const take = (sound: [number, number][], seconds: number) => {
  const s = new Float32Array(Math.round(seconds * SR));
  for (const [a, b] of sound) for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) s[i] = 0.5 * Math.sin((i / SR) * 2 * Math.PI * 180);
  return s;
};

describe("scripted pauses are cut between words, never inside one", () => {
  // "I know what it was for, [beat] Bramble." The comma leaves a real gap
  // after "for"; "Bramble" has a short silent closure before "-ble". Speech
  // recognition puts the word boundary late, inside "Bram-". The old cutter
  // took the quietest instant near that boundary: the closure, and the beat
  // landed in the middle of the name ("Bram... ble").
  const words: SpokenWord[] = [
    { w: "I", s: 0, e: 0.15 },
    { w: "know", s: 0.17, e: 0.35 },
    { w: "what", s: 0.37, e: 0.55 },
    { w: "it", s: 0.57, e: 0.65 },
    { w: "was", s: 0.67, e: 0.8 },
    { w: "for,", s: 0.82, e: 1.25 },
    { w: "Bramble.", s: 1.25, e: 1.55 },
  ];
  const sound: [number, number][] = [...words.slice(0, 5).map((w) => [w.s, w.e] as [number, number]), [0.82, 1.0], [1.18, 1.3], [1.37, 1.55]];

  it("finds the gap after the comma, not the closure inside the name", () => {
    const { cuts, missing } = pauseCuts(take(sound, 1.7), SR, words, "I know what it was for, [beat] Bramble.");
    expect(missing).toBe(0);
    expect(cuts).toHaveLength(1);
    expect(cuts[0].at).toBeGreaterThan(1.0);
    expect(cuts[0].at).toBeLessThan(1.18);
  });

  it("leaves a pause out when the take runs the words together", () => {
    const run: SpokenWord[] = [
      { w: "Sure,", s: 0, e: 0.4 },
      { w: "why", s: 0.4, e: 0.6 },
      { w: "not?", s: 0.6, e: 0.9 },
    ];
    const { cuts, missing } = pauseCuts(take([[0, 0.9]], 1.0), SR, run, "Sure. [beat] Why not.");
    expect(cuts).toEqual([]);
    expect(missing).toBe(1);
  });
});

describe("the word check", () => {
  it("a year said aloud is the year written in digits (Ep05: 'nineteen-ninety-four' heard as '1994')", () => {
    expect(wordErrors("My dad thinks it's nineteen-ninety-four.", "My dad thinks it's 1994.")).toBe(0);
    expect(wordErrors("It was nineteen oh seven.", "It was 1907.")).toBe(0);
    expect(wordErrors("Back in twenty twenty-six.", "Back in 2026.")).toBe(0);
    expect(wordErrors("Two thousand and four.", "2004.")).toBeLessThanOrEqual(1);
    expect(wordErrors("Three thousand pounds.", "3000 pounds.")).toBe(0);
  });

  it("doesn't count spelling as a mistake: 'any more' and 'anymore'", () => {
    expect(wordErrors("She's not here any more.", "She's not here anymore.")).toBe(0);
    expect(wordErrors("Everyone's talking about you.", "Every one's talking about you.")).toBe(0);
  });
  it("still counts a wrong word", () => {
    expect(wordErrors("She's not here any more.", "She's not there anymore.")).toBe(1);
    expect(wordErrors("Someone took it.", "Someone took it, whack!")).toBe(1);
  });
});
