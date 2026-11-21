import { describe, expect, it } from "vitest";
import { SFX_SECONDS } from "../src/audio/sounds";
import { compile } from "../src/director/compile";
import { compileEpisode, sceneEpisodes } from "../src/director/episode";
import { END_CARD_SECONDS } from "../src/director/timing";
import { episodes } from "../src/episodes";

// Keeping them watching. Shorts are swiped away in a second: these are rules,
// not hopes. See "Keep them watching" in docs/SCRIPTING.md.

const DEAD_AIR = 1.5; // seconds of nothing heard (no line, no sound) before it drags
const TENSION_SHOT = 3; // longest shot inside a stretch of confrontation
const s = (f: number, fps: number) => `${(f / fps).toFixed(1)}s`;

for (const ep of episodes) {
  describe(`${ep.id}: pace`, () => {
    const e = compileEpisode(ep);
    const fps = e.fps;

    it("something is heard within the first second (a line or a sound)", () => {
      const first = Math.min(...e.voiceClips.map((v) => v.from), ...e.sfx.map((x) => x.from));
      expect(first / fps).toBeLessThanOrEqual(1);
    });

    it(`no dead air longer than ${DEAD_AIR}s, unless the script holds it on purpose`, () => {
      const heard = new Uint8Array(e.frames);
      const mark = (from: number, to: number) => {
        for (let f = Math.max(0, from); f < Math.min(e.frames, to); f++) heard[f] = 1;
      };
      for (const sub of e.subtitles) mark(sub.from, sub.to);
      for (const x of e.sfx) mark(x.from, x.from + Math.round(SFX_SECONDS[x.sound] * fps));
      for (const { c, offset } of e.scenes) {
        for (const h of c.holds) mark(h.from + offset, h.to + offset);
        if (c.blackFrom !== undefined) mark(c.blackFrom + offset, offset + c.frames);
      }
      mark(e.frames - Math.round(END_CARD_SECONDS * fps), e.frames); // the end card
      const dead: string[] = [];
      for (let f = 0, run = 0; f <= e.frames; f++) {
        if (f < e.frames && !heard[f]) run++;
        else {
          if (run > DEAD_AIR * fps) dead.push(`${s(f - run, fps)}-${s(f, fps)} (${(run / fps).toFixed(1)}s)`);
          run = 0;
        }
      }
      expect(dead).toEqual([]);
    });

    it("the story turns by the middle of the episode", () => {
      const turns = e.scenes.flatMap(({ c, offset }) => (c.turn === undefined ? [] : [c.turn + offset]));
      expect(turns, "mark the turn with `turn:` in the scene where it happens").toHaveLength(1);
      expect(turns[0] / e.frames, `turn at ${s(turns[0], fps)} of ${s(e.frames, fps)}`).toBeLessThanOrEqual(0.5);
    });

    it("a cut to black comes before the end card, not under it", () => {
      const { c, offset } = e.scenes[e.scenes.length - 1];
      if (c.blackFrom === undefined) return;
      expect((e.frames - Math.round(END_CARD_SECONDS * fps) - (c.blackFrom + offset)) / fps).toBeGreaterThanOrEqual(0);
    });

    it("the last beat hits: a sting or a cut to black", () => {
      const { c, offset } = e.scenes[e.scenes.length - 1];
      const lastLine = Math.max(0, ...e.subtitles.map((x) => x.to));
      const sting = e.sfx.some((x) => (x.sound === "sting" || x.sound === "whistle") && x.from >= lastLine - fps);
      expect({ cutToBlack: c.blackFrom !== undefined && c.blackFrom + offset >= lastLine - fps, sting }).not.toEqual({ cutToBlack: false, sting: false });
    });
  });
}

// Inside a confrontation the camera keeps moving between faces.
for (const { ep, tail } of episodes.flatMap((x) => sceneEpisodes(x))) {
  describe(`${ep.id}: tension`, () => {
    const c = compile(ep, undefined, tail);
    it(`no shot runs longer than ${TENSION_SHOT}s inside a stretch of tension`, () => {
      const cuts: number[] = [0];
      for (let f = 1; f < c.frames; f++) {
        const a = c.camera(f - 1);
        const b = c.camera(f);
        if (a.shot !== b.shot || a.about !== b.about || Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) > 0.5) cuts.push(f);
      }
      cuts.push(c.frames);
      const long: string[] = [];
      for (const t of c.tension) {
        for (let i = 0; i + 1 < cuts.length; i++) {
          const inside = Math.min(cuts[i + 1], t.to) - Math.max(cuts[i], t.from);
          if (inside > TENSION_SHOT * c.fps) long.push(`shot from ${s(cuts[i], c.fps)} holds ${(inside / c.fps).toFixed(1)}s of the tension at ${s(t.from, c.fps)}`);
        }
      }
      expect(long).toEqual([]);
    });
  });
}
