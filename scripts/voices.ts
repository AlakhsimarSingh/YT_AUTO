// Renders every line of dialogue in every episode.   npm run voices
//
// Engine (src/audio/voices.ts):
//   chatterbox  expressive, local GPU (tools/tts/.venv). Timbre comes from a
//               short reference clip per character, recorded once with Kokoro.
//   kokoro      fast and flat, used for the reference clips and as fallback.
//
// Output: public/voices/<key>.wav and src/generated/voices.json (durations and
// mouth envelopes). Lines are keyed by everything that affects the audio
// (text, voice, emotion, intensity, take), so only new or changed lines are
// generated; clips no episode uses any more are removed.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { KokoroTTS } from "kokoro-js";
import { displayText, lineSpecs, pausePlan, segments } from "../src/audio/lines";
import { casting, ENGINE, ENVELOPE_FPS, lineKey, performanceFor, type LineSpec, type SpokenWord, type VoiceId, type VoiceManifest } from "../src/audio/voices";
import { episodes } from "../src/episodes";
import generated from "../src/generated/voices.json";
import { pauseCuts, splicePauses, type Cut } from "./pauses";
import { readWavMono, writeWav } from "./wav";
import { wordErrors, words } from "./wordcheck";

const OUT_DIR = "public/voices";
const MANIFEST = "src/generated/voices.json";
const TTS_DIR = "tools/tts";
const REF_DIR = `${TTS_DIR}/refs`;
const TMP_DIR = `${TTS_DIR}/tmp`;
const PYTHON = `${TTS_DIR}/.venv/${process.platform === "win32" ? "Scripts/python.exe" : "bin/python"}`;
const TARGET_PEAK = 0.85;

// What each character says in their reference recording: varied sentences so
// the voice clone hears a range of intonation.
const REFERENCE_TEXT: Record<VoiceId, string> = {
  mira: "Honestly, I'm fine. It's just a lot, you know? A new place, new people. I'll figure it out.",
  june: "Oh, you have to try the honey buns! Fresh this morning. Don't tell anyone, but they're my favourite.",
  tobin: "I've fixed every clock in this valley. Twice. Nobody says thank you. I don't need them to.",
  mayor: "Right! Lanterns, tables, the bunting. Has anyone seen the bunting? Six days, people. Six days!",
  rowan: "The water's calm tonight. I'll take you across. Mind the step, it's slippery after rain.",
  pip: "I can run it over for you! Two minutes, tops. I know a shortcut through Mrs Hale's garden.",
  hollins: "Lovely to meet you. Honestly, no pressure at all. Take your time, have a think, and call me whenever you're ready.",
  gran: "Oh, it's only me, love. The kettle's on and the garden's a mess. Ring me back when you've a minute.",
  abel: "Is that the ferry? I should be down there. The water's high tonight. Rowan? Is that you, son?",
  mum: "Hi, honey. No, it's fine, I'm just surprised you called. Is everything okay over there? You sound tired.",
};

const trimRange = (s: Float32Array, sr: number) => {
  const thr = 0.012;
  let a = 0;
  let b = s.length - 1;
  while (a < b && Math.abs(s[a]) < thr) a++;
  while (b > a && Math.abs(s[b]) < thr) b--;
  const pad = Math.round(sr * 0.04);
  const start = Math.max(0, a - pad);
  return { s: s.slice(start, Math.min(s.length, b + pad)), start };
};
const trimSilence = (s: Float32Array, sr: number) => trimRange(s, sr).s;

const normalize = (s: Float32Array) => {
  let peak = 0;
  for (const v of s) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? TARGET_PEAK / peak : 1;
  return s.map((v) => v * g);
};

// Loudness per 1/30 s, 0..1, for lip sync.
const envelope = (s: Float32Array, sr: number) => {
  const hop = sr / ENVELOPE_FPS;
  const out: number[] = [];
  for (let i = 0; i * hop < s.length; i++) {
    let sum = 0;
    let n = 0;
    for (let j = Math.floor(i * hop); j < Math.min(s.length, Math.floor((i + 1) * hop)); j++, n++) sum += s[j] * s[j];
    out.push(Math.sqrt(sum / Math.max(1, n)));
  }
  const sorted = [...out].sort((x, y) => x - y);
  const ref = sorted[Math.floor(sorted.length * 0.9)] || 1;
  return out.map((v, i) => {
    const prev = out[i - 1] ?? v;
    return Math.round(Math.min(1, ((v + prev) / 2 / ref) ** 0.8) * 1000) / 1000;
  });
};

// Play a clip at `rate` of its speed (linear interpolation): 0.88 is deeper
// and a little slower, like the same voice forty years on.
const resample = (s: Float32Array, rate: number) => {
  const out = new Float32Array(Math.floor(s.length / rate));
  for (let i = 0; i < out.length; i++) {
    const x = i * rate;
    const j = Math.floor(x);
    out[i] = s[j] + ((s[j + 1] ?? s[j]) - s[j]) * (x - j);
  }
  return out;
};

let kokoro: KokoroTTS | null = null;
const kokoroSay = async (actor: VoiceId, text: string) => {
  kokoro ??= await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
  const { voice, speed } = casting[actor];
  const audio = await kokoro.generate(text, { voice: voice as never, speed });
  return { samples: audio.audio as Float32Array, sr: audio.sampling_rate };
};

// Reference clips for voice cloning, recorded once per character.
const ensureReferences = async (actors: Set<VoiceId>) => {
  mkdirSync(REF_DIR, { recursive: true });
  for (const actor of actors) {
    const path = `${REF_DIR}/${actor}-${casting[actor].voice}.wav`;
    if (existsSync(path)) continue;
    const { samples, sr } = await kokoroSay(actor, REFERENCE_TEXT[actor]);
    const pitch = casting[actor].pitch ?? 1;
    writeWav(path, [normalize(trimSilence(pitch === 1 ? samples : resample(samples, pitch), sr))], sr);
    console.log(`  reference recorded: ${path}`);
  }
};

// A phone speaker: no lows, no highs, a little crunch.
const phoneSpeaker = (s: Float32Array, sr: number) => {
  const onePole = (hz: number) => {
    const a = Math.exp((-2 * Math.PI * hz) / sr);
    let y = 0;
    return (x: number) => (y = (1 - a) * x + a * y);
  };
  const lows = [onePole(380), onePole(380)];
  const highs = [onePole(3200), onePole(3200)];
  return s.map((x) => {
    let v = x;
    for (const lp of lows) v -= lp(v);
    for (const lp of highs) v = lp(v);
    return Math.tanh(v * 2.2) / 2.2;
  });
};

// cuts: where to splice the scripted pauses in (none for a clip that already has them).
const finish = (key: string, samples: Float32Array, sr: number, manifest: VoiceManifest, spec: LineSpec, heardWords?: SpokenWord[], cuts: Cut[] = []) => {
  const spliced = heardWords ? splicePauses(samples, sr, heardWords, cuts) : { s: samples, words: undefined };
  const { s: trimmed, start } = trimRange(spliced.s, sr);
  const s = normalize(spec.phone ? phoneSpeaker(trimmed, sr) : trimmed);
  const file = `voices/${key}.wav`;
  writeWav(join("public", file), [s], sr);
  // Word timings were measured on the untrimmed take: shift them with the trim.
  const offset = start / sr;
  const words = spliced.words?.map((w) => ({ w: w.w, s: Math.max(0, Math.round((w.s - offset) * 1000) / 1000), e: Math.max(0, Math.round((w.e - offset) * 1000) / 1000) }));
  manifest[key] = { file, seconds: Math.round((s.length / sr) * 1000) / 1000, envelope: envelope(s, sr), ...(words ? { words } : {}) };
  console.log(`  ${spec.actor.padEnd(6)} ${manifest[key].seconds.toFixed(2)}s  ${(spec.emotion ?? "").padEnd(10)} ${spec.line}`);
};

const RETAKES = 3;

// Runs a Python helper; returns its stdout lines (progress goes to stderr).
const python = (script: string, job: unknown, capture: boolean) => {
  mkdirSync(TMP_DIR, { recursive: true });
  const jobPath = `${TMP_DIR}/job-${Date.now()}.json`;
  writeFileSync(jobPath, JSON.stringify(job));
  const run = spawnSync(PYTHON, [`${TTS_DIR}/${script}`, jobPath], { encoding: "utf8", stdio: ["ignore", capture ? "pipe" : "inherit", "inherit"] });
  if (run.status !== 0) throw new Error(`${script} failed (see output above).`);
  return capture ? run.stdout.split("\n").filter((l) => l.startsWith("{")) : [];
};

type Heard = { text: string; words: SpokenWord[] };
const transcribe = (paths: string[]) => {
  const heard = new Map<string, Heard>();
  if (!paths.length) return heard;
  for (const l of python("transcribe.py", paths, true)) {
    const o = JSON.parse(l) as { path: string; text: string; words: SpokenWord[] };
    heard.set(resolve(o.path), { text: o.text, words: o.words });
  }
  return heard;
};

// missing: scripted pauses the take has no natural gap for. cuts: where the rest go.
type Take = { path: string; heard: string; errors: number; words: SpokenWord[]; missing: number; cuts: Cut[] };
const score = (t: Take) => t.errors + t.missing;

// A fresh take, and where its pauses can go.
const newTake = (path: string, h: Heard, spec: LineSpec): Take => {
  const { samples, sampleRate } = readWavMono(path);
  const { cuts, missing } = pauseCuts(samples, sampleRate, h.words, spec.line);
  return { path, heard: h.text, errors: wordErrors(displayText(spec.line), h.text), words: h.words, missing, cuts };
};

// Generate with Chatterbox, check every take with speech recognition, and
// redo takes that don't say the line (up to RETAKES times, keeping the best).
const chatterbox = async (todo: [string, LineSpec][], manifest: VoiceManifest) => {
  if (!existsSync(PYTHON)) throw new Error(`Chatterbox isn't installed (${PYTHON} missing). See tools/tts/README.md.`);
  const specs = new Map(todo);
  const best = new Map<string, Take>();
  const consider = (key: string, take: Take) => {
    const cur = best.get(key);
    if (!cur || score(take) < score(cur)) best.set(key, take);
  };

  // Existing clips are re-scored with the current word check (it improves);
  // ones that were never checked get checked now.
  const all = lineSpecsAll();
  for (const [key, m] of Object.entries(manifest)) {
    const spec = all.get(key);
    if (spec && m.heard !== undefined) manifest[key] = { ...m, errors: wordErrors(displayText(spec.line), m.heard) };
  }
  const unchecked = Object.entries(manifest).filter(([, m]) => m.heard === undefined || m.words === undefined);
  const heardOld = transcribe(unchecked.map(([, m]) => resolve("public", m.file)));
  for (const [key, m] of unchecked) {
    const spec = all.get(key);
    const h = heardOld.get(resolve("public", m.file)) ?? { text: "", words: [] };
    const heard = h.text;
    const errors = spec ? wordErrors(displayText(spec.line), heard) : 0;
    manifest[key] = { ...m, heard, errors, words: h.words };
    if (spec && errors > 0) {
      specs.set(key, spec);
      consider(key, { path: resolve("public", m.file), heard, errors, words: h.words, missing: 0, cuts: [] }); // already spliced
      console.log(`  needs a retake: ${spec.actor}: "${spec.line}" (heard "${heard}")`);
    }
  }
  if (!specs.size) return;

  await ensureReferences(new Set([...specs.values()].map((s) => s.actor)));
  let pending = [...specs.keys()].filter((k) => !best.has(k)); // new lines first
  let round = 0;
  const retakeQueue = () =>
    [...specs.keys()].filter((k) => {
      const b = best.get(k);
      return !b || score(b) > 0;
    });
  if (!pending.length) {
    pending = retakeQueue();
    round = 1; // their first take already exists
  }
  while (pending.length && round <= RETAKES) {
    console.log(round === 0 ? `Generating ${pending.length} line(s) with Chatterbox...` : `Retake ${round}: ${pending.length} line(s)`);
    const job = pending.map((key) => {
      const spec = specs.get(key)!;
      const p = performanceFor(spec.actor, spec.emotion, spec.intensity, spec.take);
      return {
        // One continuous take; pauses are spliced in afterwards (see splicePauses).
        segments: [{ text: displayText(spec.line), pause_after: 0 }],
        ref: resolve(`${REF_DIR}/${spec.actor}-${casting[spec.actor].voice}.wav`),
        exaggeration: p.exaggeration,
        cfg_weight: p.cfgWeight,
        temperature: p.temperature,
        seed: p.seed + round * 7919,
        out: resolve(`${TMP_DIR}/${key}-r${round}.wav`),
      };
    });
    python("chatterbox_job.py", job, false);
    const heard = transcribe(job.map((j) => j.out));
    for (const [i, key] of pending.entries()) {
      const h = heard.get(job[i].out) ?? { text: "", words: [] };
      consider(key, newTake(job[i].out, h, specs.get(key)!));
    }
    round++;
    pending = retakeQueue();
  }

  for (const [key, take] of best) {
    const { samples, sampleRate } = readWavMono(take.path);
    finish(key, samples, sampleRate, manifest, specs.get(key)!, take.words, take.cuts);
    manifest[key] = { ...manifest[key], heard: take.heard, errors: take.errors, ...(take.missing ? { missingPauses: take.missing } : {}) };
    if (take.errors > 0) console.log(`  ! still unclear after ${RETAKES} retakes: "${specs.get(key)!.line}" heard as "${take.heard}". Consider rephrasing.`);
    if (take.missing > 0) console.log(`  ! no natural gap for ${take.missing} pause(s) in "${specs.get(key)!.line}": left out rather than cut mid-flow.`);
  }
  // Listen to the finished clips that had silence cut in: if a word got cut
  // in two ("Bram... ble"), redo it without the pause.
  const spliced = [...best].filter(([, take]) => take.cuts.length);
  const heardFinal = transcribe(spliced.map(([key]) => resolve("public", manifest[key].file)));
  for (const [key, take] of spliced) {
    const spec = specs.get(key)!;
    const h = heardFinal.get(resolve("public", manifest[key].file));
    // A split word comes back as one word more ("Bram ble"); recognition also
    // wobbles on spelling ("Meera", "of"), which is no reason to drop a pause.
    if (!h || words(h.text).length <= words(take.heard).length) continue;
    console.log(`  ! a pause split a word in "${spec.line}" (heard "${h.text}"): kept the take without it.`);
    const { samples, sampleRate } = readWavMono(take.path);
    finish(key, samples, sampleRate, manifest, spec, take.words);
    manifest[key] = { ...manifest[key], heard: take.heard, errors: take.errors, missingPauses: take.missing + take.cuts.length };
  }
  rmSync(TMP_DIR, { recursive: true, force: true });
};

const lineSpecsAll = () => {
  const lines = new Map<string, LineSpec>();
  for (const ep of episodes) for (const spec of lineSpecs(ep).values()) lines.set(lineKey(spec), spec);
  return lines;
};

const main = async () => {
  // It removes files no listed episode uses: with the list narrowed, that would be everyone else's.
  if (process.env.WILLOWMERE_EPISODES) throw new Error("Run without WILLOWMERE_EPISODES: this step must see every episode.");
  const lines = lineSpecsAll();
  const old = generated as VoiceManifest;
  const manifest: VoiceManifest = {};
  const todo: [string, LineSpec][] = [];
  for (const [key, spec] of lines) {
    if (old[key] && existsSync(join("public", old[key].file))) manifest[key] = old[key];
    else todo.push([key, spec]);
  }
  mkdirSync(OUT_DIR, { recursive: true });

  if (ENGINE === "kokoro") {
    if (todo.length) console.log(`Generating ${todo.length} line(s) with Kokoro...`);
    for (const [key, spec] of todo) {
      // Kokoro: record each segment and join them with the scripted silence.
      const parts: Float32Array[] = [];
      let sr = 24000;
      for (const g of segments(spec.line)) {
        const r = await kokoroSay(spec.actor, g.text);
        sr = r.sr;
        parts.push(trimSilence(r.samples, sr), new Float32Array(Math.round(g.pauseAfter * sr)));
      }
      const joined = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
      parts.reduce((o, p) => (joined.set(p, o), o + p.length), 0);
      finish(key, joined, sr, manifest, spec);
    }
  } else {
    await chatterbox(todo, manifest);
  }

  // Remove clips no episode uses any more.
  for (const f of readdirSync(OUT_DIR)) {
    if (!Object.values(manifest).some((m) => m.file === `voices/${f}`)) rmSync(join(OUT_DIR, f));
  }
  // One line per clip keeps the file readable and diffs small.
  const body = Object.keys(manifest)
    .sort()
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(manifest[k])}`)
    .join(",\n");
  writeFileSync(MANIFEST, `{\n${body}\n}\n`);
  console.log(`Voices ready (${ENGINE}): ${Object.keys(manifest).length} line(s), ${todo.length} new.`);
};

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
