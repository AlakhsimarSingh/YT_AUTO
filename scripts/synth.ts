// Small offline DSP kit: everything Willowmere sounds like is made here.
// Deterministic (seeded), so the same script always produces the same audio.

import { mulberry32 } from "../src/lib/math";

export const SR = 44100;

export type Stereo = { L: Float32Array; R: Float32Array };
export const stereo = (seconds: number): Stereo => ({ L: new Float32Array(Math.ceil(seconds * SR)), R: new Float32Array(Math.ceil(seconds * SR)) });

export const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

// --- filters -----------------------------------------------------------------

export const onePoleLP = (cutoff: number) => {
  const a = Math.exp((-2 * Math.PI * cutoff) / SR);
  let y = 0;
  return (x: number) => (y = (1 - a) * x + a * y);
};

// RBJ biquad band-pass (constant skirt gain).
export const bandPass = (freq: number, q: number) => {
  const w = (2 * Math.PI * freq) / SR;
  const alpha = Math.sin(w) / (2 * q);
  const b0 = alpha;
  const b2 = -alpha;
  const a0 = 1 + alpha;
  const a1 = -2 * Math.cos(w);
  const a2 = 1 - alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x: number) => {
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
};

// --- reverb (Freeverb-style: parallel damped combs, then allpasses) -----------

const comb = (len: number, feedback: number, damp: number) => {
  const buf = new Float32Array(len);
  let i = 0;
  let store = 0;
  return (x: number) => {
    const y = buf[i];
    store = y * (1 - damp) + store * damp;
    buf[i] = x + store * feedback;
    i = (i + 1) % len;
    return y;
  };
};
const allpass = (len: number) => {
  const buf = new Float32Array(len);
  let i = 0;
  return (x: number) => {
    const b = buf[i];
    buf[i] = x + b * 0.5;
    i = (i + 1) % len;
    return b - x;
  };
};

export const reverb = (s: Stereo, wet: number, size = 0.84, damp = 0.35) => {
  const make = (spread: number) => {
    const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => comb(d + spread, size, damp));
    const aps = [556, 441, 341].map((d) => allpass(d + spread));
    return (x: number) => {
      let y = 0;
      for (const c of combs) y += c(x);
      for (const a of aps) y = a(y);
      return y * 0.12;
    };
  };
  const rl = make(0);
  const rr = make(23);
  for (let i = 0; i < s.L.length; i++) {
    const m = (s.L[i] + s.R[i]) * 0.5;
    s.L[i] = s.L[i] * (1 - wet * 0.5) + rl(m) * wet;
    s.R[i] = s.R[i] * (1 - wet * 0.5) + rr(m) * wet;
  }
};

export const normalize = (s: Stereo, peak: number) => {
  let p = 0;
  for (let i = 0; i < s.L.length; i++) p = Math.max(p, Math.abs(s.L[i]), Math.abs(s.R[i]));
  const g = p > 0 ? peak / p : 1;
  for (let i = 0; i < s.L.length; i++) {
    s.L[i] *= g;
    s.R[i] *= g;
  }
};

export const fade = (s: Stereo, inSec: number, outSec: number) => {
  const n = s.L.length;
  const a = inSec * SR;
  const b = outSec * SR;
  for (let i = 0; i < n; i++) {
    const g = Math.min(1, i / a, (n - 1 - i) / b);
    s.L[i] *= g;
    s.R[i] *= g;
  }
};

// --- felt piano -----------------------------------------------------------------
// Additive: slightly inharmonic partials, high ones decaying fast, a soft
// hammer thump, everything darkened like a piano with felt on the hammers.

export const piano = (out: Stereo, at: number, midi: number, velocity: number, hold = 4) => {
  const f = midiHz(midi);
  const start = Math.round(at * SR);
  const lowness = Math.max(0, (72 - midi) / 36);
  const life = 1.2 + lowness * 2.6;
  const len = Math.min(out.L.length - start, Math.round((Math.min(hold, life * 1.6) + 0.25) * SR));
  if (len <= 0) return;
  const pan = Math.max(-0.6, Math.min(0.6, (midi - 62) / 30));
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  const partials = [] as { w: number; a: number; d: number }[];
  for (let n = 1; n <= 9; n++) {
    const fn = n * f * Math.sqrt(1 + 0.00035 * n * n);
    if (fn > 9000) break;
    partials.push({ w: (2 * Math.PI * fn) / SR, a: (velocity * Math.exp(-n * 0.32)) / n ** 0.9, d: 1 / ((life / (1 + 0.55 * (n - 1))) * SR) });
  }
  const detune = (2 * Math.PI * f * 1.0011) / SR;
  const releaseAt = Math.round(hold * SR);
  const rnd = mulberry32(midi * 977 + start);
  const lp = onePoleLP(900 + velocity * 2500);
  for (let i = 0; i < len; i++) {
    let v = 0;
    for (const p of partials) v += p.a * Math.exp(-i * p.d) * Math.sin(p.w * i);
    v += partials[0].a * 0.35 * Math.exp(-i * partials[0].d) * Math.sin(detune * i); // second string
    const attack = Math.min(1, i / (0.006 * SR));
    const release = i > releaseAt ? Math.exp(-(i - releaseAt) / (0.09 * SR)) : 1;
    const hammer = i < 0.02 * SR ? (rnd() * 2 - 1) * 0.04 * velocity * (1 - i / (0.02 * SR)) : 0;
    const s = lp(v + hammer) * attack * release * 0.35;
    out.L[start + i] += s * gl;
    out.R[start + i] += s * gr;
  }
};

// Soft pad under the piano: detuned sines with slow swells.
export const pad = (out: Stereo, at: number, midis: number[], seconds: number, level: number) => {
  const start = Math.round(at * SR);
  const len = Math.min(out.L.length - start, Math.round((seconds + 1.5) * SR));
  for (const [k, m] of midis.entries()) {
    const f = midiHz(m);
    const w1 = (2 * Math.PI * f * 0.998) / SR;
    const w2 = (2 * Math.PI * f * 1.002) / SR;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 1.4) * (t > seconds ? Math.exp(-(t - seconds) / 0.5) : 1);
      const v = (Math.sin(w1 * i) + Math.sin(w2 * i + k)) * 0.5 * env * level;
      out.L[start + i] += v * (k % 2 ? 0.8 : 1);
      out.R[start + i] += v * (k % 2 ? 1 : 0.8);
    }
  }
};
