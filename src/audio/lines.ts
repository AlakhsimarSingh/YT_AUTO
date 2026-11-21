// Which recording each line needs, and how it's performed. Shared by
// scripts/voices.ts (to generate it) and the director (to find it), so they
// can never disagree.

import type { CastId } from "../characters/cast";
import type { Emotion } from "../characters/expressions";
import { isMulti, type AnyEpisode, type Cue } from "../director/types";
import type { LineSpec } from "./voices";

type AnyCue = Cue<string, CastId>;

// --- pauses inside a line ------------------------------------------------------
// Write [beat] (short) or [pause] (long) in a line to put real silence there:
//   "I know when judging is, [beat] Bramble."
// A name at the end of a line ("..., Bramble.") gets a beat automatically, so
// it lands as someone being addressed rather than as one more word.

export const PAUSES = { beat: 0.28, pause: 0.6 } as const;
const NAMES = ["June", "Bramble", "Tobin", "Mira", "Rowan", "Pip", "Mayor", "Gran", "Biscuit"];
const TRAILING_NAME = new RegExp(`,\\s*(${NAMES.join("|")})([.!?…]*)$`);

export type Segment = { text: string; pauseAfter: number };

export const segments = (line: string): Segment[] => {
  const marked = line.includes("[") ? line : line.replace(TRAILING_NAME, ", [beat] $1$2");
  const parts = marked.split(/\[(beat|pause)\]/);
  const out: Segment[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const text = parts[i].trim();
    const pause = parts[i + 1] as keyof typeof PAUSES | undefined;
    if (text) out.push({ text, pauseAfter: pause ? PAUSES[pause] : 0 });
    else if (pause && out.length) out[out.length - 1].pauseAfter += PAUSES[pause];
  }
  return out;
};

// Where to cut silence into a single take: after which word (counting the
// words of the displayed line), and for how long. Recording the whole line
// in one take keeps the intonation continuous; the silence is spliced in.
export const pausePlan = (line: string) => {
  let words = 0;
  const pauses: { afterWord: number; seconds: number }[] = [];
  for (const s of segments(line)) {
    words += s.text.split(/\s+/).filter(Boolean).length;
    if (s.pauseAfter > 0) pauses.push({ afterWord: words, seconds: s.pauseAfter });
  }
  return { words, pauses };
};

// The line as the audience reads it in the subtitle.
export const displayText = (line: string) => line.replace(/\s*\[(beat|pause)\]\s*/g, " ").replace(/\s+([,.!?])/g, "$1").trim();

// A line is performed with its own emotion if it has one, otherwise with the
// actor's most recent emotion earlier in the script (in the order written).
export const lineSpecs = (ep: AnyEpisode): Map<AnyCue, LineSpec> => {
  const mood = new Map<CastId, Emotion>();
  const out = new Map<AnyCue, LineSpec>();
  const cues = (isMulti(ep) ? ep.scenes.flatMap((s) => s.cues) : ep.cues) as AnyCue[];
  for (const c of cues) {
    if (c.do === "emote") mood.set(c.actor, c.emotion);
    if (c.do === "hear") {
      out.set(c, { actor: c.voice, line: c.line, emotion: c.emotion, intensity: c.intensity, take: c.take, phone: true });
      continue;
    }
    if (c.do !== "say") continue;
    const emotion = c.emotion ?? mood.get(c.actor);
    if (c.emotion) mood.set(c.actor, c.emotion);
    out.set(c, { actor: c.actor, line: c.line, emotion, intensity: c.intensity, take: c.take });
  }
  return out;
};
