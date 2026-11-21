// Measures whether a short sound reads as a footstep or as a knock (see
// tests/sound.test.ts, which holds every footstep to it).

import { SR } from "./synth";

// Does a short sound read as a footstep, or as something knocking? Measured,
// not judged by ear. A knock has a pitch: something rings (a block, a
// board, a sine). A footstep has none: it's noise, however dull or bright.
//   periodicity  how strongly the sound repeats itself at a lag of 2-25 ms
//                (a pitch between 40 and 500 Hz). Noise doesn't repeat.
//   prominence   the loudest narrow band against its own neighbourhood, in
//                dB: a ringing tone stands out locally; a dull or bright
//                (tilted) noise doesn't.
//   tail         energy left after a quarter second: a step is over by then.

const fft = (re: Float64Array, im: Float64Array) => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(a * k);
        const wi = Math.sin(a * k);
        const xr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi;
        const xi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
};

export const measure = (s: Float32Array) => {
  // Periodicity over the first 150 ms.
  const W = Math.min(s.length, Math.round(0.15 * SR));
  let e0 = 0;
  for (let i = 0; i < W; i++) e0 += s[i] * s[i];
  let periodicity = 0;
  for (let lag = Math.round(0.002 * SR); lag <= Math.round(0.025 * SR); lag++) {
    let r = 0;
    let e1 = 0;
    for (let i = 0; i + lag < W; i++) {
      r += s[i] * s[i + lag];
      e1 += s[i + lag] * s[i + lag];
    }
    periodicity = Math.max(periodicity, r / Math.sqrt(e0 * e1 + 1e-20));
  }
  // Prominence, 40 Hz - 8 kHz.
  const N = 8192;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let i = 0; i < Math.min(N, s.length); i++) re[i] = s[i];
  fft(re, im);
  const lo = Math.ceil((40 * N) / SR);
  const hi = Math.floor((8000 * N) / SR);
  const pw: number[] = [];
  for (let k = lo; k <= hi; k++) pw.push(re[k] * re[k] + im[k] * im[k] + 1e-20);
  const sm = pw.map((_, i) => (pw[Math.max(0, i - 1)] + pw[i] + pw[Math.min(pw.length - 1, i + 1)]) / 3);
  let prominence = 0;
  for (let i = 0; i < sm.length; i++) {
    const around: number[] = [];
    for (let j = i - 40; j <= i + 40; j++) if (j >= 0 && j < sm.length && Math.abs(j - i) > 6) around.push(sm[j]);
    around.sort((x, y) => x - y);
    prominence = Math.max(prominence, 10 * Math.log10(sm[i] / around[Math.floor(around.length / 2)]));
  }
  const total = s.reduce((acc, v) => acc + v * v, 0);
  let tail = 0;
  for (let i = Math.round(0.25 * SR); i < s.length; i++) tail += s[i] * s[i];
  return { periodicity, prominence, tail: tail / Math.max(1e-20, total) };
};
