// Voice casting and performance. scripts/voices.ts renders each line to
// public/voices/<key>.wav and writes src/generated/voices.json; the director
// reads durations and mouth envelopes from there.
//
// Engine: Chatterbox (local, GPU, expressive). Each character's timbre comes
// from a short reference clip recorded with their Kokoro voice, so the casting
// stays the same while Chatterbox does the acting. Set ENGINE to "kokoro" to
// fall back to the flat-but-fast model.

import type { CastId } from "../characters/cast";
import type { Emotion } from "../characters/expressions";
import { segments } from "./lines";

export type Engine = "chatterbox" | "kokoro";
export const ENGINE: Engine = "chatterbox";

// Kokoro voice (also used to record the Chatterbox reference), how much
// each character emotes by default, and `pace`: slower (-) or quicker (+)
// than the emotion alone would make them.
// `pitch`: the reference clip is resampled by this much (0.9 = deeper and
// older), so a character can share a Kokoro voice with someone and still not
// sound like them (Kokoro has only four British men).
export type VoiceSpec = { voice: string; speed: number; expressiveness: number; pace?: number; pitch?: number };

// People only ever heard, never seen (on a voicemail, through a door).
export type OffscreenVoice = "gran" | "mum";
export type VoiceId = CastId | OffscreenVoice;
export const offscreenNames: Record<OffscreenVoice, string> = { gran: "Gran · voicemail", mum: "Mum · on the phone" };

// Mira is American: she's the outsider. The villagers are British.
export const casting: Record<VoiceId, VoiceSpec> = {
  mira: { voice: "af_heart", speed: 0.96, expressiveness: 0.65 }, // guarded, polite
  june: { voice: "bf_emma", speed: 1.0, expressiveness: 0.85 }, // warm, big feelings
  tobin: { voice: "bm_george", speed: 0.88, expressiveness: 0.55 }, // bone dry
  mayor: { voice: "bm_fable", speed: 1.06, expressiveness: 0.95 }, // flustered
  rowan: { voice: "bm_daniel", speed: 0.9, expressiveness: 0.5 }, // says little
  pip: { voice: "bf_lily", speed: 1.08, expressiveness: 0.9 },
  hollins: { voice: "bm_lewis", speed: 0.98, expressiveness: 0.5 }, // smooth, unhurried, always pleasant
  gran: { voice: "bf_alice", speed: 0.86, expressiveness: 0.6, pace: -0.15 }, // warm, unhurried, a little tired
  abel: { voice: "bm_daniel", speed: 0.82, expressiveness: 0.45, pace: -0.2, pitch: 0.88 }, // Rowan's voice, older: slow, drifting
  mum: { voice: "af_sarah", speed: 1.0, expressiveness: 0.6 }, // American like Mira; brisk, careful, holding something back
};

// How each emotion changes delivery: more or less intensity, and slower or
// faster pacing (lower cfg = slower, more deliberate in Chatterbox).
const EMOTION_DELIVERY: Record<Emotion, { intensity: number; pace: number }> = {
  neutral: { intensity: 0, pace: 0.5 },
  happy: { intensity: 0.2, pace: 0.5 },
  joyful: { intensity: 0.45, pace: 0.45 },
  sad: { intensity: 0.05, pace: 0.3 }, // felt, not flat: slower, still emotional
  angry: { intensity: 0.55, pace: 0.38 },
  surprised: { intensity: 0.45, pace: 0.45 },
  worried: { intensity: 0.35, pace: 0.42 },
  suspicious: { intensity: 0.15, pace: 0.38 },
  shy: { intensity: -0.1, pace: 0.4 },
};

export type Performance = { exaggeration: number; cfgWeight: number; temperature: number; seed: number };

// Chatterbox's useful range: below ~0.4 exaggeration a line comes out flat
// and mumbled; above ~1.15 it slurs and garbles ("Someone took it, whack!"),
// and a very low cfg drags it out. Big feelings come from the direction
// inside that range, not from pushing past it.
const EXAGGERATION = { min: 0.4, max: 1.15 };
const CFG_FLOOR = 0.3;

export const performanceFor = (actor: VoiceId, emotion: Emotion | undefined, intensity = 0, take = 0): Performance => {
  const d = EMOTION_DELIVERY[emotion ?? "neutral"];
  const exaggeration = Math.max(EXAGGERATION.min, Math.min(EXAGGERATION.max, casting[actor].expressiveness + d.intensity + intensity));
  const pace = casting[actor].pace ?? 0;
  return {
    exaggeration: Math.round(exaggeration * 100) / 100,
    // Strong emotion reads better a touch slower and more deliberate.
    // A slower voice may go a little below the usual floor.
    cfgWeight: Math.round(Math.max(CFG_FLOOR + Math.min(0, pace) / 3, d.pace + pace - Math.max(0, exaggeration - 0.7) * 0.2) * 100) / 100,
    temperature: 0.8,
    seed: 1000 + take,
  };
};

// envelope: 0..1 per 1/30 s. heard/errors: what speech recognition heard in
// the take, and how many words differ from the script (bad takes get redone).
// words: when each spoken word starts and ends (seconds), for the captions.
export type SpokenWord = { w: string; s: number; e: number };
// missingPauses: scripted pauses left out because the take ran those words together.
export type VoiceClip = { file: string; seconds: number; envelope: number[]; heard?: string; errors?: number; words?: SpokenWord[]; missingPauses?: number };
export type VoiceManifest = Record<string, VoiceClip>;

export const ENVELOPE_FPS = 30;

// phone: heard through a phone speaker (band-limited after recording).
export type LineSpec = { actor: VoiceId; line: string; emotion?: Emotion; intensity?: number; take?: number; phone?: boolean };

// FNV-1a over everything that changes the audio, so edits regenerate only
// the lines they affect. Same result in Node and the browser.
export const lineKey = ({ actor, line, emotion, intensity, take, phone }: LineSpec) => {
  const { voice, speed } = casting[actor];
  const p = ENGINE === "chatterbox" ? performanceFor(actor, emotion, intensity, take) : null;
  // Segments, not the raw text, so pause rules changing also regenerates.
  // "v3": whole-line takes, pauses spliced into real gaps between words.
  const performed = segments(line).map((g) => `${g.text}~${g.pauseAfter}`).join("/");
  const s = `v3|${ENGINE}|${voice}|${speed}|${performed}|${p ? `${p.exaggeration}|${p.cfgWeight}|${p.temperature}|${p.seed}` : ""}${phone ? "|phone" : ""}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${actor}-${h.toString(16).padStart(8, "0")}`;
};
