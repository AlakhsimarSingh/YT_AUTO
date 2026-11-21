import { describe, expect, it } from "vitest";
import { footstep } from "../scripts/footsteps";
import { measure } from "../scripts/soundcheck";
import { bandPass, SR } from "../scripts/synth";
import { FLOORS, STEP_VARIANTS } from "../src/audio/sounds";
import { readdirSync } from "node:fs";
import { mulberry32 } from "../src/lib/math";

// What the first footsteps were: a decaying sine through narrow resonant
// filters. Heard as "wood striking wood". Kept here so the check is proven to
// catch it.
const oldKnock = (seed: number) => {
  const s = new Float32Array(Math.round(0.3 * SR));
  const rnd = mulberry32(seed * 131);
  const heel = bandPass(1500 + rnd() * 900, 0.9);
  const scuff = bandPass(3200 + rnd() * 1500, 1.2);
  const f0 = 80 + rnd() * 35;
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    const n = rnd() * 2 - 1;
    s[i] = Math.sin(2 * Math.PI * f0 * t) * Math.exp(-t / 0.035) * 0.9 + heel(n) * Math.exp(-t / 0.022) * 1.6 + (t > 0.045 ? scuff(n) * Math.exp(-(t - 0.045) / 0.05) * 0.5 : 0);
  }
  return s;
};

// Limits sit in the wide gap between the two: the old knock measures about
// 0.82 periodicity and 28-31 dB prominence; real footsteps (noise) stay under
// about 0.42 and 13 dB, the rest being the statistics of a short burst.
const STEP = { periodicity: 0.5, prominence: 15, tail: 0.02 };
const isFootstep = (m: ReturnType<typeof measure>) => m.periodicity <= STEP.periodicity && m.prominence <= STEP.prominence && m.tail <= STEP.tail;

describe("footsteps sound like feet, not knocks", () => {
  for (const floor of FLOORS) {
    it(`${floor}: every variant is noise-like, unpitched and short`, () => {
      const bad: string[] = [];
      for (let i = 0; i < STEP_VARIANTS; i++) {
        const m = measure(footstep(floor, i + 1).L);
        if (!isFootstep(m)) bad.push(`variant ${i}: periodicity ${m.periodicity.toFixed(2)} (max ${STEP.periodicity}), prominence ${m.prominence.toFixed(1)} dB (max ${STEP.prominence}), tail ${(m.tail * 100).toFixed(1)}%`);
      }
      expect(bad).toEqual([]);
    });
  }

  it("the check catches the old wood-block knock", () => {
    for (let i = 1; i <= STEP_VARIANTS; i++) expect(isFootstep(measure(oldKnock(i)))).toBe(false);
  });

  it("every location's floor has its footsteps on disk (npm run audio)", () => {
    const files = new Set(readdirSync("public/audio/steps"));
    const missing = FLOORS.flatMap((f) => Array.from({ length: STEP_VARIANTS }, (_, i) => `${f}-${i}.wav`)).filter((f) => !files.has(f));
    expect(missing).toEqual([]);
  });
});
