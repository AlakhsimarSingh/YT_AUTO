// Place sounds that belong to a set rather than a time of day (npm run audio):
//   clocks   Tobin's workshop: a room full of clocks, each at its own beat
//   stream   the willow bridge: the mill stream running under it
// Pure functions, so tests/sound.test.ts can measure them.

import { mulberry32 } from "../src/lib/math";
import { bandPass, normalize, onePoleLP, reverb, SR, stereo, type Stereo } from "./synth";

// --- clocks --------------------------------------------------------------------------------------
// A tick is an escapement snapping: a click of 1-3 ms (bright, broadband),
// with a little ring from the case it's in (a few ms, a few hundred Hz to a
// couple of kHz depending how big the case is). Every clock has its own beat
// and its own case; the big one in the corner goes tick... tock (alternate
// beats differ), slower and deeper. Every beat divides the loop exactly, so
// the loop has no seam.
type Clock = { beat: number; phase: number; click: number; body: number; ring: number; level: number; pan: number; tock?: boolean };
const CLOCKS: Clock[] = [
  { beat: 1.0, phase: 0.11, click: 4200, body: 900, ring: 0.012, level: 1.0, pan: 0.55, tock: true }, // the grandfather clock
  { beat: 1.0, phase: 0.47, click: 5200, body: 1500, ring: 0.005, level: 0.45, pan: -0.5 },
  { beat: 0.5, phase: 0.23, click: 6000, body: 2200, ring: 0.004, level: 0.35, pan: -0.2 },
  { beat: 0.25, phase: 0.07, click: 7000, body: 2900, ring: 0.003, level: 0.22, pan: 0.15 }, // a small carriage clock, quick and light
  { beat: 0.75, phase: 0.31, click: 4800, body: 1200, ring: 0.007, level: 0.4, pan: -0.75 },
  { beat: 1.0, phase: 0.83, click: 5600, body: 1700, ring: 0.005, level: 0.3, pan: 0.85 },
];

export const clocksBed = (seconds = 60): Stereo => {
  // Two extra seconds, crossfaded over the start: the beats repeat exactly
  // every `seconds`, so the overlap is the same ticks, and the room's echo
  // carries across the join.
  const extra = 2;
  const n = Math.round((seconds + extra) * SR);
  const out = stereo(seconds + extra);
  const rnd = mulberry32(940);
  for (const c of CLOCKS) {
    const period = Math.round(c.beat * SR);
    const len = Math.round((0.004 + c.ring * 5) * SR);
    let k = 0;
    for (let start = Math.round(c.phase * SR); start < n; start += period, k++) {
      const tock = c.tock && k % 2 === 1;
      const click = bandPass(c.click * (tock ? 0.8 : 1), 0.9);
      const body = bandPass(c.body * (tock ? 0.78 : 1), 6);
      const amp = c.level * (0.9 + rnd() * 0.2) * (tock ? 0.85 : 1);
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const noise = rnd() * 2 - 1;
        const v = click(noise) * Math.exp(-t / 0.0012) * 1.6 + body(noise) * Math.exp(-t / c.ring) * 2.2;
        if (start + i >= n) break;
        out.L[start + i] += v * amp * (1 - c.pan) * 0.5;
        out.R[start + i] += v * amp * (1 + c.pan) * 0.5;
      }
    }
  }
  // A small wooden room: a short, damped reflection, and a little room tone.
  reverb(out, 0.18, 0.55, 0.6);
  const lpL = onePoleLP(220);
  const lpR = onePoleLP(220);
  for (let i = 0; i < n; i++) {
    out.L[i] += lpL(rnd() * 2 - 1) * 0.004;
    out.R[i] += lpR(rnd() * 2 - 1) * 0.004;
  }
  const looped = loop(out, seconds, extra);
  normalize(looped, 0.5);
  return looped;
};

// Seamless loop: crossfade the `extra` seconds past the end over the start.
const loop = (s: Stereo, seconds: number, extra: number): Stereo => {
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

// --- the stream --------------------------------------------------------------------------------------
// Running water is bubbles: thousands of tiny air pockets each ringing
// briefly as it forms, the pitch rising as it shrinks (a few hundred Hz to a
// couple of kHz, 5-40 ms), over a soft broadband rush. No birds: it plays at
// any time of day.
export const streamBed = (seconds = 60): Stereo => {
  const extra = 3;
  const total = seconds + extra;
  const s = stereo(total);
  const rnd = mulberry32(318);
  const rushL = bandPass(700, 0.6);
  const rushR = bandPass(780, 0.6);
  const lowL = onePoleLP(180);
  const lowR = onePoleLP(180);
  for (let i = 0; i < s.L.length; i++) {
    const t = i / SR;
    const swell = 0.85 + 0.1 * Math.sin(t * 0.37) + 0.05 * Math.sin(t * 1.3 + 2);
    const nL = rnd() * 2 - 1;
    const nR = rnd() * 2 - 1;
    s.L[i] = (rushL(nL) * 0.14 + lowL(nL) * 0.35) * swell;
    s.R[i] = (rushR(nR) * 0.14 + lowR(nR) * 0.35) * swell;
  }
  // Bubbles: ~90 a second, in little clusters where the water breaks over stones.
  for (let t = 0; t < total - 0.05; t += -Math.log(1 - rnd() * 0.999) / 90) {
    const f0 = 300 * 2 ** (rnd() * 2.2); // 300 Hz .. 1.4 kHz
    const dur = 0.005 + rnd() * 0.035;
    const rise = 1 + rnd() * 1.2; // how far the pitch rises over the bubble
    const amp = (0.04 + rnd() * 0.08) * (f0 < 800 ? 1.2 : 0.8);
    const pan = rnd() * 1.6 - 0.8;
    const start = Math.round(t * SR);
    const len = Math.round(dur * 2.5 * SR);
    let ph = 0;
    for (let i = 0; i < len && start + i < s.L.length; i++) {
      const tt = i / SR;
      const f = f0 * (1 + (rise - 1) * Math.min(1, tt / dur));
      ph += (2 * Math.PI * f) / SR;
      const v = Math.sin(ph) * Math.exp(-tt / dur) * amp * Math.min(1, i / 30);
      s.L[start + i] += v * (1 - pan) * 0.5;
      s.R[start + i] += v * (1 + pan) * 0.5;
    }
  }
  reverb(s, 0.25, 0.78, 0.5);
  // Heard from the bank, not with your head in it: the very top rolled off.
  const topL = onePoleLP(4000);
  const topR = onePoleLP(4000);
  for (let i = 0; i < s.L.length; i++) {
    s.L[i] = topL(s.L[i]);
    s.R[i] = topR(s.R[i]);
  }
  const out = loop(s, seconds, extra);
  normalize(out, 0.55);
  return out;
};
