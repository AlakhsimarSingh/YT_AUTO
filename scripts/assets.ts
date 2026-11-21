// Fingerprints of every file the episodes are made from that isn't code:
// voice takes, voice references, score and sound, fonts.
//
//   npm run assets:lock     record them in assets.lock.json (after a deliberate change)
//   npm run assets:verify   check the files on disk still match it
//
// Rebuilding from scratch (npm run build:all) must reproduce the locked files.
// Most come back byte-identical. Voice takes are made on the GPU, whose
// floating-point rounding can differ in the last bits (about -74 dB, far below
// hearing), so sound files also get a "sound print": their exact length and
// loudness every 50 ms. A file whose bytes moved but whose sound print still
// matches is the same recording; anything else is a real change.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { readWavMono } from "./wav";

const LOCK = "assets.lock.json";
const ROOTS = ["public/voices", "public/audio", "public/fonts", "tools/tts/refs", "src/generated"];
const PRINT_HOP = 0.05; // seconds
const PRINT_TOLERANCE = 0.002; // loudness, 0..1

type Entry = { sha256: string; print?: string };

const walk = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)])) : [];

// Length in samples, then RMS loudness per hop (3 decimals).
const soundPrint = (file: string) => {
  const { samples, sampleRate } = readWavMono(file);
  const hop = Math.round(sampleRate * PRINT_HOP);
  const rms: string[] = [];
  for (let i = 0; i < samples.length; i += hop) {
    let e = 0;
    const end = Math.min(samples.length, i + hop);
    for (let j = i; j < end; j++) e += samples[j] * samples[j];
    rms.push(Math.sqrt(e / Math.max(1, end - i)).toFixed(3));
  }
  return `${samples.length}:${rms.join(",")}`;
};

// The voice manifest: which clip each line uses and how long it is (the
// envelopes and word times inside follow from the audio).
const manifestPrint = (file: string) => {
  const m = JSON.parse(readFileSync(file, "utf8")) as Record<string, { file: string; seconds: number }>;
  return Object.keys(m)
    .sort()
    .map((k) => `${k}=${m[k].file}@${m[k].seconds.toFixed(2)}`)
    .join(";");
};

const fingerprint = (file: string): Entry => {
  const raw = readFileSync(file);
  // Text is hashed with line endings normalised, so a checkout on another OS still matches.
  const data = /\.(json|txt)$/.test(file) ? Buffer.from(raw.toString("utf8").replace(/\r\n/g, "\n")) : raw;
  const sha256 = createHash("sha256").update(data).digest("hex");
  if (file.endsWith(".wav")) return { sha256, print: soundPrint(file) };
  if (file.endsWith("voices.json")) return { sha256, print: manifestPrint(file) };
  return { sha256 };
};

const samePrint = (a: string, b: string) => {
  if (a === b) return true;
  const [la, ra] = a.split(":");
  const [lb, rb] = b.split(":");
  if (la !== lb || ra === undefined || rb === undefined) return false;
  const x = ra.split(",").map(Number);
  const y = rb.split(",").map(Number);
  return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) <= PRINT_TOLERANCE);
};

const fingerprints = () => {
  const out: Record<string, Entry> = {};
  for (const file of ROOTS.flatMap(walk).sort()) out[relative(".", file).split("\\").join("/")] = fingerprint(file);
  return out;
};

const mode = process.argv[2];
if (mode === "lock") {
  const now = fingerprints();
  // One file per line keeps the lock readable and its diffs small.
  const body = Object.keys(now)
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(now[k])}`)
    .join(",\n");
  writeFileSync(LOCK, `{\n${body}\n}\n`);
  console.log(`${LOCK}: ${Object.keys(now).length} files`);
} else if (mode === "verify") {
  if (!existsSync(LOCK)) throw new Error(`${LOCK} is missing: run npm run assets:lock`);
  const locked = JSON.parse(readFileSync(LOCK, "utf8")) as Record<string, Entry>;
  const now = fingerprints();
  const problems: string[] = [];
  let rounding = 0;
  for (const f of Object.keys(locked)) if (!(f in now)) problems.push(`missing  ${f}`);
  for (const f of Object.keys(now)) {
    const was = locked[f];
    if (!was) problems.push(`new      ${f}`);
    else if (was.sha256 !== now[f].sha256) {
      if (was.print && now[f].print && samePrint(was.print, now[f].print)) rounding++;
      else problems.push(`changed  ${f}`);
    }
  }
  for (const p of problems) console.log(p);
  const note = rounding ? ` (${rounding} differ only by GPU rounding, inaudible)` : "";
  console.log(problems.length ? `${problems.length} file(s) differ from ${LOCK}` : `All ${Object.keys(now).length} files match ${LOCK}${note}`);
  process.exit(problems.length ? 1 : 0);
} else {
  console.log("usage: tsx scripts/assets.ts lock|verify");
  process.exit(2);
}
