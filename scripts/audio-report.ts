// Loudness report for a generated sound file, one bar per second, so the mix
// can be sanity-checked without listening.  npx tsx scripts/audio-report.ts <file.wav>
import { readWavMono } from "./wav";

const { samples, sampleRate } = readWavMono(process.argv[2]);
let peak = 0;
for (const v of samples) peak = Math.max(peak, Math.abs(v));
console.log(`${(samples.length / sampleRate).toFixed(1)}s  peak ${peak.toFixed(2)}${peak > 0.99 ? "  CLIPPING" : ""}`);
for (let s = 0; s * sampleRate < samples.length; s++) {
  let sum = 0;
  const end = Math.min(samples.length, (s + 1) * sampleRate);
  for (let i = s * sampleRate; i < end; i++) sum += samples[i] * samples[i];
  const db = 10 * Math.log10(sum / (end - s * sampleRate) + 1e-12);
  console.log(`${String(s).padStart(3)}s ${db.toFixed(0).padStart(4)} dB ${"#".repeat(Math.max(0, Math.round((db + 60) / 2)))}`);
}
