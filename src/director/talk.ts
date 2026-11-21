// Mouth movement from a line of dialogue, without audio. Vowels open the
// mouth, consonants half-open it, spaces and punctuation close it. Once TTS
// is in, the same shape is driven by the audio's loudness instead.

import { clamp } from "../lib/math";

const openness = (c: string) => {
  if (/[aeiouyAEIOUY]/.test(c)) return 1;
  if (/[a-zA-Z]/.test(c)) return 0.5;
  if (/[.,!?…;:—-]/.test(c)) return -1; // a pause
  return 0;
};

// Reading time for a line: ~13 characters per second plus a beat.
export const lineSeconds = (line: string) => 0.5 + line.length / 13;

// Mouth opening 0..1 at time t (seconds) into a line that lasts `dur`.
export const talkAt = (line: string, t: number, dur: number) => {
  if (t < 0 || t > dur) return 0;
  const speakDur = Math.max(0.2, dur - 0.35); // leave the end of the line closed
  const u = t / speakDur;
  if (u >= 1) return 0;
  const i = Math.floor(u * line.length);
  // Average neighbours so the mouth doesn't flicker char by char.
  let o = 0;
  for (const k of [-1, 0, 1]) o += Math.max(0, openness(line[i + k] ?? " ")) * (k === 0 ? 0.5 : 0.25);
  if (openness(line[i]) < 0) o = 0;
  const syllable = 0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 4.2);
  const envelope = clamp(t / 0.08) * clamp((speakDur - t) / 0.12);
  return clamp(o * (0.35 + 0.65 * syllable) * envelope);
};
