// Compiles a whole episode: one scene, or several joined by cuts. Each scene
// is compiled (and QA'd) on its own; this stitches their timelines together.

import type { VoiceManifest } from "../audio/voices";
import type { CastId } from "../characters/cast";
import generatedVoices from "../generated/voices.json";
import { compile, type Compiled, type Subtitle, type VoiceCue } from "./compile";
import { END_CARD_ROOM } from "./timing";
import { isMulti, type AnyEpisode, type Episode, type Mood, type Sfx } from "./types";

export type EpisodeCompiled = {
  episode: AnyEpisode;
  fps: number;
  frames: number;
  seconds: number;
  scenes: { c: Compiled; offset: number }[];
  subtitles: Subtitle[];
  voiceClips: VoiceCue[];
  music: { from: number; mood: Mood }[];
  motifs: { from: number; actor: CastId }[];
  sfx: { from: number; sound: Sfx }[];
};

// The scenes of an episode as plain single-location episodes.
export const sceneEpisodes = (ep: AnyEpisode): { ep: Episode; tail: number }[] => {
  if (!isMulti(ep)) return [{ ep, tail: END_CARD_ROOM }];
  return ep.scenes.map((s, i) => {
    const last = i === ep.scenes.length - 1;
    return {
      ep: { ...s, id: `${ep.id}-s${i + 1}`, title: ep.title, part: ep.part, fps: ep.fps, endCard: last ? ep.endCard : undefined } as Episode,
      // The last scene always leaves room for the end card after its last line.
      tail: last ? Math.max(s.tail ?? 0, END_CARD_ROOM) : (s.tail ?? 0.8),
    };
  });
};

export const compileEpisode = (ep: AnyEpisode, voices: VoiceManifest = generatedVoices as VoiceManifest): EpisodeCompiled => {
  const scenes: { c: Compiled; offset: number }[] = [];
  let offset = 0;
  for (const { ep: s, tail } of sceneEpisodes(ep)) {
    const c = compile(s, voices, tail);
    scenes.push({ c, offset });
    offset += c.frames;
  }
  const shift = <T extends { from: number }>(xs: T[], o: number) => xs.map((x) => ({ ...x, from: x.from + o }));
  return {
    episode: ep,
    fps: scenes[0].c.fps,
    frames: offset,
    seconds: offset / scenes[0].c.fps,
    scenes,
    subtitles: scenes.flatMap(({ c, offset: o }) =>
      c.subtitles.map((s) => ({ ...s, from: s.from + o, to: s.to + o, words: s.words.map((w) => ({ ...w, from: w.from + o, to: w.to + o })) })),
    ),
    voiceClips: scenes.flatMap(({ c, offset: o }) => shift(c.voiceClips, o)),
    music: scenes.flatMap(({ c, offset: o }) => shift(c.music, o)),
    motifs: scenes.flatMap(({ c, offset: o }) => shift(c.motifs, o)),
    sfx: scenes.flatMap(({ c, offset: o }) => shift(c.sfx, o)),
  };
};

// The scene playing at an episode frame, and the frame within it.
export const sceneAt = (e: EpisodeCompiled, frame: number) => {
  let i = 0;
  while (i + 1 < e.scenes.length && e.scenes[i + 1].offset <= frame) i++;
  return { ...e.scenes[i], local: frame - e.scenes[i].offset, index: i };
};
