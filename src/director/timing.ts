// Resolves every cue and shot time to absolute seconds. Lines take their
// length from the generated voice clip when there is one, otherwise from an
// estimate, so a script can be written and previewed before voices exist.

import { displayText, lineSpecs, segments } from "../audio/lines";
import { lineKey, type VoiceClip, type VoiceManifest } from "../audio/voices";
import type { CastId } from "../characters/cast";
import { lineSeconds } from "./talk";
import type { Cue, Episode, When } from "./types";

export const LINE_TAIL = 0.2; // a breath after each line before it counts as finished
export const END_CARD_ROOM = 3.4;
export const END_CARD_SECONDS = 3.0; // the card fades in this long before the end

export class TimingError extends Error {}

type AnyCue = Cue<string, CastId>;
// Distributive, so each cue keeps its own fields (line, gesture name, ...).
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type TimedCue = DistOmit<AnyCue, "at"> & { at: number; end: number; clip?: VoiceClip };

export const resolveTiming = (ep: Episode, voices: VoiceManifest, tail = END_CARD_ROOM) => {
  const cues = ep.cues as AnyCue[];
  const byId = new Map<string, AnyCue>();
  for (const c of cues) {
    if (!c.id) continue;
    if (byId.has(c.id)) throw new TimingError(`Two cues share the id "${c.id}"`);
    byId.set(c.id, c);
  }

  const specs = lineSpecs(ep);
  const clipOf = (c: AnyCue) => {
    const spec = specs.get(c);
    return spec ? voices[lineKey(spec)] : undefined;
  };
  const lengthOf = (c: AnyCue) => {
    if (c.do === "say" || c.do === "hear") {
      const clip = clipOf(c);
      // At least long enough to read the subtitle comfortably (16 chars/s).
      const shown = displayText(c.line);
      return c.seconds ?? Math.max(clip ? clip.seconds + LINE_TAIL : lineSeconds(shown) + segments(c.line).reduce((s, g) => s + g.pauseAfter, 0), shown.length / 16);
    }
    if (c.do === "gesture") return c.seconds ?? 1.6;
    return 0;
  };

  const startMemo = new Map<AnyCue, number>();
  const resolving = new Set<AnyCue>();
  const resolveWhen = (w: When, what: string): number => {
    if (typeof w === "number") return w;
    const ref = "after" in w ? w.after : w.with;
    const target = byId.get(ref);
    if (!target) throw new TimingError(`${what} refers to "${ref}", but no cue has that id`);
    if ("after" in w && target.do === "walk") {
      throw new TimingError(`${what} waits for walk "${ref}" to end; walk lengths depend on routing, so use a time or a line instead`);
    }
    const start = startOf(target);
    return ("after" in w ? start + lengthOf(target) : start) + (w.plus ?? 0);
  };
  const startOf = (c: AnyCue): number => {
    const known = startMemo.get(c);
    if (known !== undefined) return known;
    if (resolving.has(c)) throw new TimingError(`Cue "${c.id}" is timed relative to itself (a loop)`);
    resolving.add(c);
    const s = resolveWhen(c.at, c.id ? `Cue "${c.id}"` : `A ${c.do} cue for ${c.actor}`);
    resolving.delete(c);
    startMemo.set(c, s);
    return s;
  };

  const timed: TimedCue[] = cues
    .map((c) => {
      const at = startOf(c);
      return { ...c, at, end: at + lengthOf(c), clip: clipOf(c) } as TimedCue;
    })
    .sort((a, b) => a.at - b.at);

  const shots = ep.shots.map((s, i) => ({ ...s, at: resolveWhen(s.at, `Shot ${i + 1} (${s.type})`) })).sort((a, b) => a.at - b.at);
  const music = (ep.music ?? []).map((m, i) => ({ ...m, at: resolveWhen(m.at, `Music cue ${i + 1}`) })).sort((a, b) => a.at - b.at);
  const lastEnd = Math.max(0, ...timed.map((c) => c.end));
  let seconds = ep.seconds ?? lastEnd + tail;
  const writing = (ep.writing ?? []).map((w, i) => {
    const at = resolveWhen(w.at, `Writing ${i + 1} (on ${w.on})`);
    const seconds = w.until !== undefined ? resolveWhen(w.until, `Writing ${i + 1} (on ${w.on}), until`) - at : w.seconds;
    return { ...w, at, seconds };
  });
  const sfx = (ep.sfx ?? []).map((s, i) => ({ ...s, at: resolveWhen(s.at, `Sound ${i + 1} (${s.sound})`) }));
  const hide = (ep.hide ?? []).map((h, i) => ({ ...h, at: resolveWhen(h.at, `Hide ${i + 1} (${h.prop})`) }));
  const span = (s: { from: When; to: When }, what: string) => ({ from: resolveWhen(s.from, what), to: resolveWhen(s.to, `${what}, end`) });
  const turn = ep.turn === undefined ? undefined : resolveWhen(ep.turn, "The turn");
  const tension = (ep.tension ?? []).map((s, i) => span(s, `Tension ${i + 1}`));
  const holds = (ep.holds ?? []).map((s, i) => span(s, `Hold ${i + 1}`));
  const cutToBlack = ep.cutToBlack === undefined ? undefined : resolveWhen(ep.cutToBlack, "Cut to black");
  // A hard ending: the end card comes up over the black, never over the last shot.
  if (cutToBlack !== undefined && ep.seconds === undefined) seconds = Math.max(seconds, cutToBlack + END_CARD_SECONDS);
  return { cues: timed, shots, music, writing, sfx, hide, seconds, turn, tension, holds, cutToBlack };
};
