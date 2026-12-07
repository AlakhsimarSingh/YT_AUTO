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

// --- place sounds -------------------------------------------------------------------------------
import { clocksBed, streamBed } from "../scripts/ambiences";

// Loudness in 5 ms frames, in dB below the loudest frame.
const framesDb = (s: Float32Array) => {
  const hop = Math.round(0.005 * SR);
  const rms: number[] = [];
  for (let i = 0; i + hop <= s.length; i += hop) {
    let e = 0;
    for (let j = i; j < i + hop; j++) e += s[j] * s[j];
    rms.push(Math.sqrt(e / hop) + 1e-12);
  }
  const top = Math.max(...rms);
  return rms.map((r) => 20 * Math.log10(r / top));
};
// Distinct events: frames that jump up by 12 dB over the frame before.
const onsets = (db: number[]) => db.filter((d, i) => i > 0 && d > -30 && d - db[i - 1] > 12).length;
const zeroCrossingHz = (s: Float32Array) => {
  let z = 0;
  for (let i = 1; i < s.length; i++) if ((s[i - 1] < 0) !== (s[i] < 0)) z++;
  return (z / 2) * (SR / s.length);
};
// No click where the loop joins: the jump across the seam is no bigger than
// the sound's own ordinary steps (its 99th-percentile sample-to-sample step).
const seamJump = (s: Float32Array) => {
  const steps: number[] = [];
  for (let i = 1; i < s.length; i += 7) steps.push(Math.abs(s[i] - s[i - 1]));
  steps.sort((a, b) => a - b);
  return Math.abs(s[0] - s[s.length - 1]) / steps[Math.floor(steps.length * 0.99)];
};

describe("place sounds are what they claim to be", () => {
  const clocks = clocksBed(20).L;
  const stream = streamBed(20).L;

  it("the workshop is clocks: separate short ticks, several a second, silence between", () => {
    const db = framesDb(clocks);
    const perSecond = onsets(db) / 20;
    expect(perSecond).toBeGreaterThan(5); // six clocks at their own beats: about ten ticks a second
    expect(perSecond).toBeLessThan(16);
    // Ticks are clicks, not a hum: most of the time the room is quiet.
    expect(db.filter((d) => d > -20).length / db.length).toBeLessThan(0.35);
  });

  it("the stream is running water: continuous, unpitched, mid-bright (not hiss, not rumble)", () => {
    const db = framesDb(stream);
    expect(db.filter((d) => d > -20).length / db.length).toBeGreaterThan(0.7);
    const m = measure(stream.slice(SR * 5, SR * 6));
    expect(m.periodicity).toBeLessThan(0.5); // no single ringing pitch
    const hz = zeroCrossingHz(stream.slice(SR * 2, SR * 12));
    expect(hz).toBeGreaterThan(150);
    expect(hz).toBeLessThan(2500);
  });

  it("both loop without a click at the seam", () => {
    expect(seamJump(clocks)).toBeLessThan(1.5);
    expect(seamJump(stream)).toBeLessThan(1.5);
  });
});
