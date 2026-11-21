// Footsteps, one sound per kind of floor. Used by scripts/audio.ts; checked by
// tests/sound.test.ts.
//
// A footstep is noise, never a note. The first version was a decaying sine
// through narrow resonant filters, and a short decaying tone is exactly a wood
// block ("wood striking wood"). So: no oscillators and no resonant filters,
// only noise shaped by plain one-pole filters and envelopes:
//   heel   a soft thud: low-passed noise, a 2 ms attack, a fast decay
//   toe    a smaller second contact as the foot rolls through
//   floor  what the ground adds: grit on cobbles, a crunch on a garden path,
//          nothing much on boards or carpet (soft-soled shoes)

import type { Floor } from "../src/audio/sounds";
import { mulberry32 } from "../src/lib/math";
import { normalize, onePoleLP, SR, stereo, type Stereo } from "./synth";

type Recipe = {
  heelLP: number; // brightness of the thud, Hz
  heelDecay: number; // seconds
  body: number; // weight under it (noise below 250 Hz)
  toe: number; // level of the toe contact, 0..1
  toeAt: [number, number]; // when it lands after the heel, seconds (random within)
  grit: number; // sparse tiny clicks, high-passed (stones shifting)
  crunch: number; // dense high-passed rustle over the step (gravel, dry grass)
  crunchLength: number; // seconds
  level: number; // peak after normalising
};

const RECIPES: Record<Floor, Recipe> = {
  cobbles: { heelLP: 1800, heelDecay: 0.022, body: 0.6, toe: 0.45, toeAt: [0.06, 0.09], grit: 0.35, crunch: 0.08, crunchLength: 0.07, level: 0.8 },
  path: { heelLP: 900, heelDecay: 0.03, body: 0.7, toe: 0.4, toeAt: [0.08, 0.11], grit: 0.15, crunch: 0.3, crunchLength: 0.13, level: 0.75 },
  wood: { heelLP: 1100, heelDecay: 0.026, body: 0.4, toe: 0.35, toeAt: [0.07, 0.1], grit: 0, crunch: 0.04, crunchLength: 0.05, level: 0.75 },
  carpet: { heelLP: 700, heelDecay: 0.03, body: 0.35, toe: 0.25, toeAt: [0.08, 0.11], grit: 0, crunch: 0, crunchLength: 0, level: 0.6 },
};

export const FOOTSTEP_SECONDS = 0.3;

// One contact: noise, a 2 ms rise, an exponential fall, low-passed (twice,
// for a gentle slope with no peak), with weight added underneath.
const contact = (out: Float32Array, at: number, decay: number, lp: number, body: number, level: number, rnd: () => number) => {
  const lpA = onePoleLP(lp);
  const lpB = onePoleLP(lp);
  const lowA = onePoleLP(250);
  const lowB = onePoleLP(250);
  const start = Math.round(at * SR);
  const n = Math.min(out.length - start, Math.round(decay * 8 * SR));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = (1 - Math.exp(-t / 0.002)) * Math.exp(-t / decay);
    const x = rnd() * 2 - 1;
    const bright = lpB(lpA(x));
    const low = lowB(lowA(x)) * 4; // the low band is quieter after filtering: bring it up
    out[start + i] += (bright + low * body) * env * level;
  }
};

export const footstep = (floor: Floor, seed: number): Stereo => {
  const r = RECIPES[floor];
  const rnd = mulberry32(seed * 131 + floor.length * 7);
  const s = stereo(FOOTSTEP_SECONDS);
  const mono = new Float32Array(s.L.length);
  contact(mono, 0.004, r.heelDecay, r.heelLP * (0.9 + rnd() * 0.2), r.body, 1, rnd);
  const toeAt = r.toeAt[0] + rnd() * (r.toeAt[1] - r.toeAt[0]);
  contact(mono, toeAt, r.heelDecay * 0.8, r.heelLP * 1.2, r.body * 0.5, r.toe * (0.85 + rnd() * 0.3), rnd);

  // What the floor adds, high-passed (noise minus its low-passed self).
  const hpLP = onePoleLP(2200);
  const gritLP = onePoleLP(2500);
  let grain = 0; // samples left in the current stone's click
  let grainLevel = 0;
  for (let i = 0; i < mono.length; i++) {
    const t = i / SR;
    let tex = 0;
    if (r.crunch > 0 && t < r.crunchLength * 1.5) {
      const x = rnd() * 2 - 1;
      tex += (x - hpLP(x)) * r.crunch * Math.exp(-t / r.crunchLength) * (0.5 + rnd());
    }
    // Grit: a few stones shifting in the first 90 ms, each a 1.5 ms burst of hiss.
    if (r.grit > 0 && grain === 0 && t < 0.09 && rnd() < 0.0012) {
      grain = Math.round(0.0015 * SR);
      grainLevel = r.grit * (0.4 + rnd() * 0.6) * (1 - t / 0.09);
    }
    if (grain > 0) {
      const x = rnd() * 2 - 1;
      tex += (x - gritLP(x)) * grainLevel * (grain / (0.0015 * SR));
      grain--;
    }
    mono[i] += tex;
  }
  s.L.set(mono);
  s.R.set(mono);
  normalize(s, r.level);
  return s;
};
