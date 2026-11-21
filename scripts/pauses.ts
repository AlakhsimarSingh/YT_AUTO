// Cutting a line's scripted pauses ([beat], [pause]) into one continuous
// take. Used by scripts/voices.ts; tested in tests/voice.test.ts.

import { displayText, pausePlan } from "../src/audio/lines";
import type { SpokenWord } from "../src/audio/voices";

// Each scripted pause is cut into the take inside a real gap between the two
// words: the longest run of quiet around where speech recognition puts the
// boundary. Its word times are only roughly right, and the quietest instant
// near them can be a consonant's closure inside the next word ("Bram|ble");
// a gap between words is longer than any closure. A take with no gap where
// the script wants a pause runs the words together, and silence cut in there
// sounds like a glitch, so it counts against the take (and is left out).
const QUIET_HOP = 0.01;
const MIN_GAP = 0.06;
export type Cut = { at: number; seconds: number }; // at: seconds into the take

const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");

// Which heard word ends where the script's word `afterWord` ends: matched by
// spelling near its expected position, else by position.
const heardIndex = (planned: string[], afterWord: number, words: SpokenWord[]) => {
  const guess = Math.round((afterWord * words.length) / Math.max(1, planned.length));
  const want = norm(planned[afterWord - 1] ?? "");
  let best = -1;
  for (let k = 1; k < words.length; k++) {
    if (norm(words[k - 1].w) !== want) continue;
    if (best < 0 || Math.abs(k - guess) < Math.abs(best - guess)) best = k;
  }
  return Math.max(1, Math.min(words.length - 1, best > 0 ? best : guess));
};

export const pauseCuts = (s: Float32Array, sr: number, words: SpokenWord[], line: string) => {
  const plan = pausePlan(line);
  const cuts: Cut[] = [];
  if (!plan.pauses.length) return { cuts, missing: 0 };
  if (words.length < 2) return { cuts, missing: plan.pauses.length };
  const hop = Math.round(sr * QUIET_HOP);
  const rms: number[] = [];
  for (let i = 0; i + hop <= s.length; i += hop) {
    let e = 0;
    for (let j = i; j < i + hop; j++) e += s[j] * s[j];
    rms.push(Math.sqrt(e / hop));
  }
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.9)] || 1;
  const quiet = (i: number) => (rms[i] ?? 0) < loud * 0.08;
  const planned = displayText(line).split(/\s+/).filter(Boolean);
  let missing = 0;
  for (const p of plan.pauses) {
    const k = heardIndex(planned, p.afterWord, words);
    const a = words[k - 1];
    const b = words[k];
    const from = Math.floor((a.s + (a.e - a.s) * 0.3) / QUIET_HOP);
    const to = Math.ceil((b.s + (b.e - b.s) * 0.5) / QUIET_HOP);
    let best: { mid: number; len: number } | null = null;
    for (let i = from; i <= to; ) {
      if (!quiet(i)) {
        i++;
        continue;
      }
      let j = i;
      while (j <= to && quiet(j)) j++;
      const len = (j - i) * QUIET_HOP;
      if (!best || len > best.len) best = { mid: ((i + j) / 2) * QUIET_HOP, len };
      i = j;
    }
    if (best && best.len >= MIN_GAP) cuts.push({ at: best.mid, seconds: p.seconds });
    else missing++;
  }
  return { cuts: cuts.sort((x, y) => x.at - y.at), missing };
};

// Cut the silences in (with short fades so the edges don't click), and shift
// the later words to match.
export const splicePauses = (s: Float32Array, sr: number, words: SpokenWord[], cuts: Cut[]) => {
  if (!cuts.length) return { s, words };
  const out = new Float32Array(s.length + cuts.reduce((n, c) => n + Math.round(c.seconds * sr), 0));
  const gaps: [number, number][] = [];
  let src = 0;
  let dst = 0;
  for (const c of cuts) {
    const at = Math.max(src, Math.min(s.length, Math.round(c.at * sr)));
    out.set(s.subarray(src, at), dst);
    dst += at - src;
    gaps.push([dst, dst + Math.round(c.seconds * sr)]);
    dst = gaps[gaps.length - 1][1];
    src = at;
  }
  out.set(s.subarray(src), dst);
  const fade = Math.round(sr * 0.006);
  for (const [a, b] of gaps) {
    for (let i = 1; i <= fade && a - i >= 0; i++) out[a - i] *= (i - 1) / fade;
    for (let i = 0; i < fade && b + i < out.length; i++) out[b + i] *= i / fade;
  }
  const shifted = words.map((w) => {
    const add = cuts.filter((c) => w.s >= c.at).reduce((n, c) => n + c.seconds, 0);
    return { ...w, s: w.s + add, e: w.e + add };
  });
  return { s: out, words: shifted };
};
