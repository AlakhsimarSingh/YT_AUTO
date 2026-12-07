// Generates every non-voice sound, in code:   npm run audio
//   public/audio/ambience-village.wav   wind, leaves and birdsong (seamless loop)
//   public/audio/steps/step-<n>.wav     footsteps on cobbles (variants)
//   public/audio/score/<episode>.wav    felt-piano score, composed per episode
//                                       from its music cues (light / tension / tender)

import { mkdirSync, rmSync } from "node:fs";
import { AMBIENCE, AMBIENCE_CITY_RAIN, AMBIENCE_CLOCKS, AMBIENCE_EVENING, AMBIENCE_RAIN, AMBIENCE_STREAM, FLOORS, FLUTTER_VARIANTS, flutterFile, scoreFile, sfxFile, stepFile, STEP_VARIANTS } from "../src/audio/sounds";
import { footstep } from "./footsteps";
import { clocksBed, streamBed } from "./ambiences";
import { compileEpisode } from "../src/director/episode";
import type { CastId } from "../src/characters/cast";
import type { Mood } from "../src/director/types";
import { episodes } from "../src/episodes";
import { mulberry32 } from "../src/lib/math";
import { bandPass, fade, normalize, onePoleLP, pad, piano, reverb, SR, stereo, type Stereo } from "./synth";
import { writeWav } from "./wav";

const save = (path: string, s: Stereo) => writeWav(path, [s.L, s.R], SR);

// --- ambience ---------------------------------------------------------------

const ambience = (seconds: number): Stereo => {
  const total = seconds + 3;
  const s = stereo(total);
  const rnd = mulberry32(2024);
  const lpL = onePoleLP(380);
  const lpR = onePoleLP(380);
  const leafL = bandPass(4200, 0.7);
  const leafR = bandPass(4600, 0.7);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const gust = 0.55 + 0.25 * Math.sin(t * 0.33) + 0.2 * Math.sin(t * 0.81 + 1.3);
    const nL = rnd() * 2 - 1;
    const nR = rnd() * 2 - 1;
    s.L[i] += lpL(nL) * 0.9 * gust + leafL(nL) * 0.05 * gust * gust;
    s.R[i] += lpR(nR) * 0.9 * gust + leafR(nR) * 0.05 * gust * gust;
  }
  // Birds: little chirp phrases at random intervals, at random distances.
  const birds = stereo(total);
  for (let t = 0.6; t < total - 1; t += 1.1 + rnd() * 3.4) {
    const base = 2600 + rnd() * 1600;
    const chirps = 2 + Math.floor(rnd() * 5);
    const dist = 0.25 + rnd() * 0.75;
    const pan = rnd() * 2 - 1;
    const rising = rnd() < 0.5;
    let at = t;
    for (let c = 0; c < chirps; c++) {
      const len = 0.05 + rnd() * 0.05;
      const n = Math.round(len * SR);
      const start = Math.round(at * SR);
      let ph = 0;
      for (let i = 0; i < n && start + i < birds.L.length; i++) {
        const k = i / n;
        const f = base * (rising ? 0.8 + k * 0.45 : 1.2 - k * 0.4);
        ph += (2 * Math.PI * f) / SR;
        const v = (Math.sin(ph) + 0.25 * Math.sin(2 * ph)) * Math.sin(Math.PI * k) ** 2 * 0.12 * (1.1 - dist);
        birds.L[start + i] += v * (1 - pan) * 0.5;
        birds.R[start + i] += v * (1 + pan) * 0.5;
      }
      at += len + 0.03 + rnd() * 0.06;
    }
  }
  reverb(birds, 0.5, 0.86, 0.4);
  for (let i = 0; i < s.L.length; i++) {
    s.L[i] = s.L[i] * 0.18 + birds.L[i];
    s.R[i] = s.R[i] * 0.18 + birds.R[i];
  }
  // Seamless loop: crossfade the extra tail over the start.
  const x = 3 * SR;
  const n = Math.round(seconds * SR);
  const out = stereo(seconds);
  for (let i = 0; i < n; i++) {
    const g = i < x ? i / x : 1;
    out.L[i] = s.L[i] * g + (i < x ? s.L[n + i] * (1 - g) : 0);
    out.R[i] = s.R[i] * g + (i < x ? s.R[n + i] * (1 - g) : 0);
  }
  normalize(out, 0.7);
  return out;
};

// Seamless loop: crossfade a tail of `extra` seconds over the start.
const loopify = (s: Stereo, seconds: number, extra: number): Stereo => {
  const n = Math.round(seconds * SR);
  const x = Math.round(extra * SR);
  const out = stereo(seconds);
  for (let i = 0; i < n; i++) {
    const g = i < x ? i / x : 1;
    out.L[i] = s.L[i] * g + (i < x ? s.L[n + i] * (1 - g) : 0);
    out.R[i] = s.R[i] * g + (i < x ? s.R[n + i] * (1 - g) : 0);
  }
  return out;
};

// Rain: a soft wash (no individual drips: they read as tapping), with a low
// body and slow swells as the shower thickens and eases.
const rainBed = (seconds: number): Stereo => {
  const s = stereo(seconds + 3);
  const rnd = mulberry32(77);
  const hiL = bandPass(5200, 0.5);
  const hiR = bandPass(5600, 0.5);
  const midL = bandPass(1400, 0.6);
  const midR = bandPass(1300, 0.6);
  const lowL = onePoleLP(250);
  const lowR = onePoleLP(250);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const swell = 0.8 + 0.12 * Math.sin(t * 0.21) + 0.08 * Math.sin(t * 0.53 + 2);
    const nL = rnd() * 2 - 1;
    const nR = rnd() * 2 - 1;
    s.L[i] = (hiL(nL) * 0.5 + midL(nL) * 0.35 + lowL(nL) * 0.9) * swell;
    s.R[i] = (hiR(nR) * 0.5 + midR(nR) * 0.35 + lowR(nR) * 0.9) * swell;
  }
  const out = loopify(s, seconds, 3);
  normalize(out, 0.55);
  return out;
};

// Evening: barely any wind and the occasional distant owl.
const eveningBed = (seconds: number): Stereo => {
  const s = stereo(seconds + 3);
  const rnd = mulberry32(55);
  const lpL = onePoleLP(300);
  const lpR = onePoleLP(300);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const gust = 0.6 + 0.25 * Math.sin(t * 0.27) + 0.15 * Math.sin(t * 0.71 + 1);
    s.L[i] = lpL(rnd() * 2 - 1) * 0.05 * gust;
    s.R[i] = lpR(rnd() * 2 - 1) * 0.05 * gust;
  }
  const owls = stereo(seconds + 3);
  for (let t = 4 + rnd() * 3; t < seconds; t += 9 + rnd() * 8) {
    const pan = rnd() * 1.6 - 0.8;
    const hoots = rnd() < 0.5 ? [0, 0.55] : [0, 0.4, 0.75, 1.3];
    for (const h of hoots) {
      const start = Math.round((t + h) * SR);
      const len = Math.round(0.32 * SR);
      for (let i = 0; i < len && start + i < owls.L.length; i++) {
        const k = i / len;
        const f = 380 * (1 + 0.06 * Math.sin(Math.PI * k)) * (1 - 0.05 * k);
        const v = Math.sin((2 * Math.PI * f * i) / SR) * Math.sin(Math.PI * k) ** 1.5 * 0.05;
        owls.L[start + i] += v * (1 - pan);
        owls.R[start + i] += v * (1 + pan);
      }
    }
  }
  reverb(owls, 0.7, 0.88, 0.45);
  for (let i = 0; i < s.L.length; i++) {
    s.L[i] += owls.L[i];
    s.R[i] += owls.R[i];
  }
  const out = loopify(s, seconds, 3);
  normalize(out, 0.5);
  return out;
};

// A city flat at night: rain on the window (muffled by the glass), the low
// hum of traffic far below, now and then a car hissing past on wet road.
const cityRainBed = (seconds: number): Stereo => {
  const s = stereo(seconds + 3);
  const rnd = mulberry32(61);
  const glassL = bandPass(900, 0.5);
  const glassR = bandPass(1000, 0.5);
  const humL = onePoleLP(90);
  const humR = onePoleLP(95);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const swell = 0.85 + 0.1 * Math.sin(t * 0.17) + 0.05 * Math.sin(t * 0.61 + 1);
    const nL = rnd() * 2 - 1;
    const nR = rnd() * 2 - 1;
    s.L[i] = (glassL(nL) * 0.35 + humL(nL) * 1.6) * swell;
    s.R[i] = (glassR(nR) * 0.35 + humR(nR) * 1.6) * swell;
  }
  // Drops tapping the pane: soft, sparse, irregular.
  for (let t = 0.05; t < seconds + 3; t += 0.03 + rnd() * 0.12) {
    const start = Math.round(t * SR);
    const pan = rnd();
    const v = 0.02 + rnd() * 0.05;
    const f = 2400 + rnd() * 2600;
    for (let i = 0; i < 220 && start + i < s.L.length; i++) {
      const x = Math.sin((2 * Math.PI * f * i) / SR) * Math.exp(-i / 40) * v;
      s.L[start + i] += x * (1 - pan);
      s.R[start + i] += x * pan;
    }
  }
  // Cars on the wet road below.
  for (let t = 3 + rnd() * 4; t < seconds; t += 7 + rnd() * 9) {
    const len = 2.6 + rnd() * 1.2;
    const dir = rnd() < 0.5 ? 1 : -1;
    const hiss = bandPass(1800, 0.7);
    for (let i = 0; i < len * SR && Math.round(t * SR) + i < s.L.length; i++) {
      const k = i / (len * SR);
      const env = Math.sin(Math.PI * k) ** 2 * 0.09;
      const v = hiss(rnd() * 2 - 1) * env;
      const pan = 0.5 + dir * (k - 0.5) * 0.8;
      s.L[Math.round(t * SR) + i] += v * (1 - pan);
      s.R[Math.round(t * SR) + i] += v * pan;
    }
  }
  const out = loopify(s, seconds, 3);
  normalize(out, 0.5);
  return out;
};

// --- story sound effects --------------------------------------------------------

// A country bus pulling away: the door sighs shut, the diesel gathers itself
// and grumbles off up the lane.
const bus = (): Stereo => {
  const s = stereo(5.5);
  const rnd = mulberry32(23);
  const air = bandPass(3000, 0.8);
  const rumbleLP = onePoleLP(220);
  let ph = 0;
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    // Door: a short hiss at the start.
    const door = air(rnd() * 2 - 1) * Math.exp(-Math.max(0, t - 0.05) / 0.25) * (t > 0.05 ? 0.5 : 0);
    // Engine: pitch rises as it pulls off, fading with distance.
    const f = 38 + 22 * Math.min(1, Math.max(0, t - 0.6) / 2.2);
    ph += (2 * Math.PI * f) / SR;
    const firing = Math.sin(ph) * 0.6 + Math.sign(Math.sin(ph * 2)) * 0.25;
    const away = Math.min(1, t / 0.6) * Math.exp(-Math.max(0, t - 1.6) / 1.6);
    const engine = rumbleLP(firing + (rnd() * 2 - 1) * 0.4) * away * 1.6;
    const pan = 0.5 + Math.min(0.35, Math.max(0, t - 1.5) * 0.12);
    s.L[i] = door * 0.8 + engine * (1 - pan) * 2;
    s.R[i] = door * 0.8 + engine * pan * 2;
  }
  reverb(s, 0.3, 0.8);
  fade(s, 0.01, 0.6);
  normalize(s, 0.6);
  return s;
};

// A mallet on a wooden stake: a dull knock with a short woody ring.
const thunk = (): Stereo => {
  const s = stereo(0.4);
  const rnd = mulberry32(9);
  const body = bandPass(320, 2.2);
  const click = bandPass(2200, 1.5);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const n = rnd() * 2 - 1;
    const v = Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t / 0.05) * 0.8 + body(n) * Math.exp(-t / 0.06) * 2.2 + click(n) * Math.exp(-t / 0.008) * 1.5;
    s.L[i] = v;
    s.R[i] = v;
  }
  normalize(s, 0.85);
  return s;
};

// A phone on silent: two short vibrating buzzes.
const buzz = (): Stereo => {
  const s = stereo(1.1);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const on = (t < 0.38 || (t > 0.55 && t < 0.93) ? 1 : 0) * Math.min(1, (t % 0.55) / 0.02);
    const v = (Math.sin(2 * Math.PI * 165 * t) + 0.35 * Math.sign(Math.sin(2 * Math.PI * 165 * t)) * 0.4) * on * 0.6;
    s.L[i] = v;
    s.R[i] = v;
  }
  const lp = onePoleLP(1200);
  for (let i = 0; i < s.L.length; i++) s.L[i] = s.R[i] = lp(s.L[i]);
  normalize(s, 0.7);
  return s;
};

// A kettle coming to the boil: breathy rising pitch that settles into a whistle.
const whistle = (): Stereo => {
  const s = stereo(3.2);
  const rnd = mulberry32(11);
  let ph = 0;
  const breath = bandPass(2600, 3);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const rise = Math.min(1, t / 1.6);
    const f = 1500 + 900 * rise + Math.sin(t * 31) * 12;
    ph += (2 * Math.PI * f) / SR;
    const tone = Math.sin(ph) * rise ** 1.5 * 0.5;
    const air = breath(rnd() * 2 - 1) * (0.35 + 0.4 * (1 - rise));
    const env = Math.min(1, t / 0.3) * Math.min(1, (3.2 - t) / 0.4);
    s.L[i] = (tone + air) * env;
    s.R[i] = (tone + air) * env;
  }
  reverb(s, 0.25);
  normalize(s, 0.6);
  return s;
};

// --- dramatic hits -------------------------------------------------------------

// Air rushing in ahead of a reveal: noise swept up through a band filter,
// crossing from left to right.
const whoosh = (): Stereo => {
  const len = 1.0;
  const s = stereo(len);
  const rnd = mulberry32(41);
  for (let i = 0, ph = 0; i < s.L.length; i++) {
    const t = i / SR;
    const k = t / len;
    const env = Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 2;
    // A resonant one-pole band, its centre sweeping 250 Hz -> 3.5 kHz.
    const f = 250 * 14 ** k;
    ph += (2 * Math.PI * f) / SR;
    const v = (rnd() * 2 - 1) * (0.4 + 0.6 * Math.abs(Math.sin(ph * 0.5))) * env;
    s.L[i] = v * (1 - k);
    s.R[i] = v * k;
  }
  const lpL = onePoleLP(2800);
  const lpR = onePoleLP(2800);
  for (let i = 0; i < s.L.length; i++) {
    s.L[i] = lpL(s.L[i]);
    s.R[i] = lpR(s.R[i]);
  }
  reverb(s, 0.25);
  normalize(s, 0.45);
  return s;
};

// A deep hit as something lands: a sub thump dropping in pitch, a soft
// felted knock on top, and a long dark tail.
const impact = (): Stereo => {
  const s = stereo(2.6);
  const rnd = mulberry32(43);
  const knock = bandPass(180, 1.2);
  for (let i = 0, ph = 0; i < s.L.length; i++) {
    const t = i / SR;
    const f = 34 + 46 * Math.exp(-t / 0.12);
    ph += (2 * Math.PI * f) / SR;
    const v = Math.sin(ph) * Math.exp(-t / 0.7) + knock(rnd() * 2 - 1) * Math.exp(-t / 0.05) * 1.4;
    s.L[i] = v;
    s.R[i] = v;
  }
  reverb(s, 0.35, 0.9, 0.6);
  normalize(s, 0.7);
  return s;
};

// The cliffhanger: a struck cluster low on the piano (two semitones rubbing),
// over an impact, ringing out unresolved.
const sting = (): Stereo => {
  const s = stereo(3.6);
  for (const [m, v] of [
    [38, 0.9],
    [50, 0.7],
    [56, 0.55],
    [57, 0.5],
    [63, 0.35],
  ] as const)
    piano(s, 0.0, m, v, 3.2);
  const hit = impact();
  for (let i = 0; i < Math.min(s.L.length, hit.L.length); i++) {
    s.L[i] += hit.L[i] * 0.8;
    s.R[i] += hit.R[i] * 0.8;
  }
  reverb(s, 0.3, 0.9);
  fade(s, 0.0, 1.2);
  normalize(s, 0.8);
  return s;
};

// A heartbeat under a confrontation: lub-dub at 72 bpm, felt more than heard.
const heartbeat = (): Stereo => {
  const s = stereo(8);
  const beat = 60 / 72;
  const lp = onePoleLP(140);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const p = t % beat;
    const thump = (at: number, level: number) => (p >= at ? Math.sin(2 * Math.PI * 52 * (p - at)) * Math.exp(-(p - at) / 0.07) * level : 0);
    const v = lp(thump(0, 1) + thump(0.26, 0.7));
    s.L[i] = v;
    s.R[i] = v;
  }
  fade(s, 0.4, 0.8);
  normalize(s, 0.5);
  return s;
};

// --- footsteps: scripts/footsteps.ts -------------------------------------------

// --- pigeon wings -------------------------------------------------------------------
// A burst of wing claps that speeds up and fades, over a soft whoosh.

const flutter = (seed: number): Stereo => {
  const s = stereo(0.9);
  const rnd = mulberry32(seed * 17 + 3);
  const air = onePoleLP(700);
  const claps = 9 + Math.floor(rnd() * 6);
  let at = 0.01;
  for (let c = 0; c < claps; c++) {
    const bp = bandPass(1000 + rnd() * 1400, 1.1);
    const start = Math.round(at * SR);
    const gain = (1 - c / claps) ** 0.7;
    for (let i = 0; i < 0.03 * SR && start + i < s.L.length; i++) {
      const v = bp(rnd() * 2 - 1) * Math.exp(-i / (0.006 * SR)) * gain;
      s.L[start + i] += v * (0.8 + rnd() * 0.4);
      s.R[start + i] += v * (0.8 + rnd() * 0.4);
    }
    at += 0.05 - c * 0.0015 + rnd() * 0.012;
  }
  for (let i = 0; i < s.L.length; i++) {
    const w = air(rnd() * 2 - 1) * Math.exp(-i / (0.35 * SR)) * 0.6;
    s.L[i] += w;
    s.R[i] += w;
  }
  normalize(s, 0.8);
  return s;
};

// --- the score ------------------------------------------------------------------

type Bar = { lh: number[]; rh: number[]; mel?: number[]; pad?: number[] };

// D major. Each mood is a short progression that repeats while the mood lasts.
const MOODS: Record<Exclude<Mood, "none">, { bpm: number; wet: number; bars: Bar[] }> = {
  light: {
    bpm: 84,
    wet: 0.22,
    bars: [
      { lh: [50, 57], rh: [62, 66, 69, 74], mel: [78, 76] },
      { lh: [45, 52], rh: [61, 64, 69, 73], mel: [76, 73] },
      { lh: [47, 54], rh: [62, 66, 71, 74], mel: [74, 78] },
      { lh: [43, 50], rh: [62, 67, 71, 74], mel: [79, 74] },
    ],
  },
  tension: {
    bpm: 64,
    wet: 0.4,
    bars: [
      { lh: [35, 47], rh: [74, 73], pad: [59, 62, 66] },
      { lh: [31, 43], rh: [71, 74], pad: [59, 62, 67] },
      { lh: [28, 40], rh: [67, 71], pad: [55, 59, 64] },
      { lh: [30, 42], rh: [70, 73], pad: [58, 61, 66] },
    ],
  },
  tender: {
    bpm: 60,
    wet: 0.48,
    bars: [
      { lh: [43, 50], rh: [59, 62, 67], mel: [74, 71, 69], pad: [55, 62] },
      { lh: [42, 50], rh: [57, 62, 66], mel: [69, 66, 69], pad: [54, 62] },
      { lh: [40, 47], rh: [55, 59, 64], mel: [71, 67, 66], pad: [52, 59] },
      { lh: [38, 50], rh: [57, 62, 66], mel: [66, 64, 62], pad: [50, 57] },
    ],
  },
};

const playMood = (mood: Exclude<Mood, "none">, out: Stereo, from: number, to: number, seed: number) => {
  const { bpm, bars } = MOODS[mood];
  const beat = 60 / bpm;
  const rnd = mulberry32(seed);
  const human = () => (rnd() - 0.5) * 0.018; // a pianist, not a sequencer
  for (let b = 0, t = from; t < to - 0.4; b++, t += beat * 4) {
    const bar = bars[b % bars.length];
    if (mood === "light") {
      piano(out, t + human(), bar.lh[0], 0.42, beat * 2);
      piano(out, t + beat * 2 + human(), bar.lh[1], 0.3, beat * 2);
      const pattern = [0, 1, 2, 1, 3, 2, 1, 2];
      pattern.forEach((p, k) => {
        if (t + (k * beat) / 2 < to - 0.2) piano(out, t + (k * beat) / 2 + human(), bar.rh[p], 0.16 + rnd() * 0.08, beat * 0.45);
      });
      if (bar.mel && b % 2 === 1) {
        piano(out, t + human(), bar.mel[0], 0.3, beat * 1.4);
        piano(out, t + beat * 1.5 + human(), bar.mel[1], 0.26, beat * 2);
      }
    } else if (mood === "tension") {
      piano(out, t + human(), bar.lh[0], 0.38, beat * 3.5);
      piano(out, t + human() + 0.02, bar.lh[1], 0.28, beat * 3.5);
      piano(out, t + beat + human(), bar.rh[0], 0.14, beat * 1.5);
      piano(out, t + beat * 3 + human(), bar.rh[1], 0.12, beat * 1.5);
      if (bar.pad) pad(out, t, bar.pad, beat * 4, 0.012);
    } else {
      piano(out, t + human(), bar.lh[0], 0.32, beat * 4);
      piano(out, t + 0.05 + human(), bar.lh[1], 0.24, beat * 4);
      bar.rh.forEach((m, k) => piano(out, t + 0.12 + k * 0.07 + human(), m, 0.18, beat * 3.5)); // rolled chord
      bar.mel?.forEach((m, k) => {
        if (t + (k + 1) * beat < to - 0.3) piano(out, t + (k + 1) * beat + human(), m, 0.27, beat * 1.6);
      });
      if (bar.pad) pad(out, t, bar.pad, beat * 4, 0.01);
    }
  }
};

// --- themes -------------------------------------------------------------------------
// The show's theme closes every episode; each main character has a few
// notes of their own, cued by the script for their big moment.
// [midi, beat offset, length in beats]

const THEME: [number, number, number][] = [
  [78, 0, 1],
  [76, 1, 1],
  [74, 2, 1],
  [69, 3, 2],
  [74, 5, 3],
];
const MOTIFS: Record<CastId, [number, number, number][]> = {
  mira: [[69, 0, 1], [74, 1, 1], [76, 2, 1.5], [73, 3.5, 2]], // a question that doesn't resolve
  june: [[69, 0, 1], [74, 1, 0.5], [78, 1.5, 2.5]], // warm, open
  tobin: [[50, 0, 2], [57, 2, 1], [55, 3, 3]], // low, slow, gruff
  mayor: [[74, 0, 0.5], [76, 0.5, 0.5], [74, 1, 0.5], [71, 1.5, 0.5], [74, 2, 2]], // fussing
  rowan: [[57, 0, 2], [64, 2, 2], [69, 4, 3]], // open water
  pip: [[79, 0, 0.5], [81, 0.5, 0.5], [83, 1, 1.5]], // up, quick
  hollins: [[62, 0, 1], [61, 1, 1], [62, 2, 0.5], [68, 2.5, 2.5]], // polite, then the tritone
  abel: [[57, 0, 2], [64, 2, 2], [62, 4, 4]], // Rowan's open water, but it doesn't arrive: it drifts back
};

const phrase = (out: Stereo, at: number, notes: [number, number, number][], beat: number, velocity: number) => {
  for (const [m, b, len] of notes) piano(out, at + b * beat, m, velocity, len * beat);
};

const score = (
  segments: { from: number; to: number; mood: Mood }[],
  motifs: { at: number; actor: CastId }[],
  seconds: number,
): Stereo => {
  const master = stereo(seconds);
  // Motifs and the closing theme, played softly with plenty of room.
  const themes = stereo(seconds);
  for (const m of motifs) phrase(themes, m.at, MOTIFS[m.actor], 0.62, 0.3);
  const themeAt = Math.max(0, seconds - 3.2);
  pad(themes, themeAt, [50, 57, 62], 3.0, 0.012);
  phrase(themes, themeAt + 0.15, THEME, 0.42, 0.32);
  reverb(themes, 0.5);
  for (let k = 0; k < themes.L.length; k++) {
    master.L[k] += themes.L[k];
    master.R[k] += themes.R[k];
  }
  segments.forEach((seg, i) => {
    if (seg.mood === "none") return;
    const part = stereo(seconds);
    playMood(seg.mood, part, seg.from, seg.to, 1000 + i);
    reverb(part, MOODS[seg.mood].wet);
    // Fade in at the cue, fade out across the next one.
    for (let k = 0; k < part.L.length; k++) {
      const t = k / SR;
      const g = Math.min(1, Math.max(0, (t - seg.from) / 0.8)) * Math.min(1, Math.max(0, 1 - (t - seg.to) / 1.4));
      master.L[k] += part.L[k] * g;
      master.R[k] += part.R[k] * g;
    }
  });
  fade(master, 0.01, 1.2);
  normalize(master, 0.75);
  return master;
};

// --- main -------------------------------------------------------------------------

const main = async () => {
  // It removes files no listed episode uses: with the list narrowed, that would be everyone else's.
  if (process.env.WILLOWMERE_EPISODES) throw new Error("Run without WILLOWMERE_EPISODES: this step must see every episode.");
  mkdirSync("public/audio/steps", { recursive: true });
  // Scores are per episode id: clear them so a renamed or removed episode leaves nothing stale.
  rmSync("public/audio/score", { recursive: true, force: true });
  mkdirSync("public/audio/score", { recursive: true });

  save(`public/${AMBIENCE}`, ambience(90));
  save(`public/${AMBIENCE_RAIN}`, rainBed(60));
  save(`public/${AMBIENCE_EVENING}`, eveningBed(60));
  save(`public/${AMBIENCE_CITY_RAIN}`, cityRainBed(60));
  save(`public/${AMBIENCE_CLOCKS}`, clocksBed(60));
  save(`public/${AMBIENCE_STREAM}`, streamBed(60));
  // Footsteps for every kind of floor; old files go, so nothing stale is played.
  rmSync("public/audio/steps", { recursive: true, force: true });
  mkdirSync("public/audio/steps", { recursive: true });
  for (const floor of FLOORS) for (let i = 0; i < STEP_VARIANTS; i++) save(`public/${stepFile(floor, i)}`, footstep(floor, i + 1));
  for (let i = 0; i < FLUTTER_VARIANTS; i++) save(`public/${flutterFile(i)}`, flutter(i + 1));
  save(`public/${sfxFile("thunk")}`, thunk());
  save(`public/${sfxFile("buzz")}`, buzz());
  save(`public/${sfxFile("whistle")}`, whistle());
  save(`public/${sfxFile("bus")}`, bus());
  save(`public/${sfxFile("whoosh")}`, whoosh());
  save(`public/${sfxFile("impact")}`, impact());
  save(`public/${sfxFile("sting")}`, sting());
  save(`public/${sfxFile("heartbeat")}`, heartbeat());

  for (const ep of episodes) {
    const c = compileEpisode(ep);
    const segs = c.music.map((m, i) => ({
      from: m.from / c.fps,
      to: (c.music[i + 1]?.from ?? c.frames) / c.fps,
      mood: m.mood,
    }));
    // The closing theme takes over the end card, so the mood fades out under it.
    if (segs.length) segs[segs.length - 1].to = Math.min(segs[segs.length - 1].to, c.seconds - 3.2);
    const motifs = c.motifs.map((m) => ({ at: m.from / c.fps, actor: m.actor }));
    save(`public/${scoreFile(ep.id)}`, score(segs, motifs, c.seconds));
    console.log(`${ep.id}: score ${segs.map((s) => `${s.mood}@${s.from.toFixed(1)}s`).join(" → ")}`);
  }
  console.log("Audio ready.");
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
