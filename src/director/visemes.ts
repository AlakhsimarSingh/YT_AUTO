// Mouth shapes from the words being said. We know when each word starts and
// ends (speech recognition) and how loud the voice is each frame; letters
// inside a word are spread across its time, and each sound maps to a shape.
// Loudness scales how open the mouth is, so it always matches the audio.

import type { SpokenWord } from "../audio/voices";
import { clamp, lerp } from "../lib/math";

export type Viseme = { open: number; width: number; round: number };

const REST: Viseme = { open: 0, width: 1, round: 0 };

const shapeOf = (c: string): Viseme => {
  switch (c) {
    case "a":
      return { open: 1, width: 1.05, round: 0 };
    case "e":
    case "i":
    case "y":
      return { open: 0.55, width: 1.3, round: 0 };
    case "o":
      return { open: 0.8, width: 0.75, round: 1 };
    case "u":
    case "w":
    case "q":
      return { open: 0.45, width: 0.55, round: 1 };
    case "m":
    case "b":
    case "p":
      return { open: 0, width: 0.9, round: 0 }; // lips together
    case "f":
    case "v":
      return { open: 0.15, width: 0.95, round: 0 };
    case "s":
    case "z":
    case "t":
    case "d":
    case "n":
      return { open: 0.25, width: 1.15, round: 0 };
    default:
      return { open: 0.4, width: 1, round: 0 };
  }
};

const mix = (a: Viseme, b: Viseme, k: number): Viseme => ({ open: lerp(a.open, b.open, k), width: lerp(a.width, b.width, k), round: lerp(a.round, b.round, k) });

// The mouth at time t (seconds into the line), given the voice's loudness (0..1).
export const visemeAt = (words: SpokenWord[], t: number, loudness: number): Viseme => {
  const w = words.find((x) => t >= x.s && t < x.e);
  if (!w) return { ...REST, open: clamp(loudness * 0.6) * 0.5 };
  const letters = w.w.toLowerCase().replace(/[^a-z]/g, "") || "a";
  const u = ((t - w.s) / Math.max(0.01, w.e - w.s)) * letters.length;
  const i = Math.min(letters.length - 1, Math.floor(u));
  const s = mix(shapeOf(letters[i]), shapeOf(letters[Math.min(letters.length - 1, i + 1)]), clamp(u - i) * 0.5);
  return { ...s, open: s.open * clamp(loudness * 1.25) };
};
