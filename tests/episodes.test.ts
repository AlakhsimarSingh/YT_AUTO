import { describe, expect, it } from "vitest";
import { bodyRadius, footprint } from "../src/characters/body";
import { HEAD_CY, HEAD_R } from "../src/characters/parts/prims";
import { wordsIn, type Writing } from "../src/world/writing";
import { angleDelta } from "../src/lib/geom";
import type { CharacterLook } from "../src/characters/types";
import { lineOfSightBlocked, obstacleHeight } from "../src/director/camera";
import { compile, ScriptError } from "../src/director/compile";
import { compileEpisode, sceneEpisodes } from "../src/director/episode";
import { END_CARD_SECONDS } from "../src/director/timing";
import { episode, type Episode } from "../src/director/types";
import { checkOverlaps, obstacleDistance } from "../src/engine/collision";
import { checkMotion } from "../src/engine/motionCheck";
import { episodes } from "../src/episodes";
import { square } from "../src/world/locations/square";

// Does a standing person at p cut the line from camera to subject?
const blocksView = (cam: number[], focus: number[], p: [number, number], look: CharacterLook) => {
  const top = 0.76 * look.build.height + 0.25 * look.build.head + 0.27;
  for (let k = 0.05; k < 0.92; k += 0.02) {
    const x = cam[0] + (focus[0] - cam[0]) * k;
    const y = cam[1] + (focus[1] - cam[1]) * k;
    const z = cam[2] + (focus[2] - cam[2]) * k;
    if (Math.hypot(x - p[0], z - p[1]) < 0.3 && y < top) return true;
  }
  return false;
};

// Every scene of every episode in src/episodes/index.ts is checked here automatically.
for (const { ep, tail } of episodes.flatMap((e) => sceneEpisodes(e))) {
  describe(`episode ${ep.id}`, () => {
    const c = compile(ep, undefined, tail);

    for (const a of [...c.actors, ...c.extras]) {
      it(`${a.id}: no speed jumps, teleports or heading snaps`, () => {
        const issues = checkMotion((f) => a.pose(f), c.frames, c.fps);
        expect(issues, issues.map((i) => `frame ${i.frame}: ${i.kind} (${i.detail})`).join("\n")).toEqual([]);
      });
    }

    it("nothing sinks into anything (actors, props, ground)", () => {
      // A villager may touch what they stand in (their own spot) or sit on (the bench).
      const extras = c.extras.map((e) => {
        const seated = e.routine.kind === "sit";
        const touching = c.obstacles.filter((o) => o.name === `villager ${e.id}` || (seated && obstacleDistance(o, [e.x[0], e.z[0]]) < footprint(e.look))).map((o) => o.name);
        return { name: e.id, look: e.look, pose: e.pose, exempt: { obstacles: touching, ground: seated } };
      });
      const issues = checkOverlaps({
        actors: [...c.actors.map((a) => ({ name: a.id as string, look: a.look, pose: a.pose })), ...extras],
        obstacles: c.obstacles,
        frames: c.frames,
        ground: c.ground,
      });
      expect(issues, issues.map((i) => `frame ${i.frame} (+${i.frames - 1}): ${i.detail}`).join("\n")).toEqual([]);
    });

    it("the camera is never inside a prop, an actor or the ground", () => {
      const bad: string[] = [];
      for (let f = 0; f < c.frames; f++) {
        const { pos } = c.camera(f);
        const xz: [number, number] = [pos[0], pos[2]];
        if (pos[1] < c.ground(pos[0], pos[2]) + 0.15) bad.push(`frame ${f}: camera below ground`);
        for (const o of c.obstacles) {
          // Hovering above a low prop (a step, a crate) is fine; being inside it isn't.
          if (obstacleDistance(o, xz) < 0.15 && pos[1] < obstacleHeight(o) + 0.2) bad.push(`frame ${f}: camera inside ${o.name}`);
        }
        for (const a of c.actors) {
          const pose = a.pose(f);
          const p = pose.position;
          // An insert on what someone holds sits right by them: only their
          // actual head and body are off limits.
          if (c.camera(f).shot === "insert" && c.camera(f).about === a.id) {
            const h = a.look.build.height;
            const y = pos[1] - p[1];
            const r = Math.hypot(pos[0] - p[0], pos[2] - p[2]);
            const head = Math.hypot(r, y - (0.76 * h + HEAD_CY * a.look.build.head));
            if (head < HEAD_R * a.look.build.head + 0.04) bad.push(`frame ${f}: camera inside ${a.id}'s head`);
            if (y > 0.3 * h && y < 0.76 * h && r < bodyRadius(a.look, y) + 0.04) bad.push(`frame ${f}: camera inside ${a.id}'s body`);
            continue;
          }
          if (Math.hypot(pos[0] - p[0], pos[2] - p[2]) < footprint(a.look) + 0.1 && pos[1] < p[1] + 1.4) bad.push(`frame ${f}: camera inside ${a.id}`);
        }
      }
      expect([...new Set(bad)].slice(0, 12)).toEqual([]);
    });

    it("the subject is never hidden behind scenery", () => {
      const bad: string[] = [];
      for (let f = 0; f < c.frames; f++) {
        const cam = c.camera(f);
        if (lineOfSightBlocked(cam.pos, cam.focus, c.obstacles)) bad.push(`frame ${f}`);
      }
      expect(bad.slice(0, 8), `subject hidden at ${bad.length} frames`).toEqual([]);
    });

    it("nobody walks between the camera and the subject (villagers or cast)", () => {
      const bad: string[] = [];
      for (let f = 0; f < c.frames; f++) {
        const cam = c.camera(f);
        if (cam.shot === "wide") continue;
        for (const e of c.extras) {
          if (blocksView(cam.pos, cam.focus, [e.x[f], e.z[f]], e.look)) bad.push(`frame ${f}: ${e.id}`);
        }
        for (const a of c.actors) {
          if (cam.subjects.includes(a.id)) continue;
          if (blocksView(cam.pos, cam.focus, [a.x[f], a.z[f]], a.look)) bad.push(`frame ${f}: ${a.id}`);
        }
      }
      expect(bad.slice(0, 8), `${bad.length} blocked frames`).toEqual([]);
    });

    it("nobody talks to someone with their head turned away from them", () => {
      // If the body faces a listener, the head must too (a scripted look at
      // an object or place is fine). Turning your back to deliver a line is
      // a choice; facing someone while looking off into space is a bug.
      const bad: string[] = [];
      for (const s of c.subtitles) {
        const speaker = c.actors.find((a) => a.id === s.actor);
        if (!speaker) continue; // an off-screen voice (a voicemail)
        for (let f = s.from + 6; f < s.to; f += 6) {
          const lookCue = [...c.cues].reverse().find((q) => q.actor === s.actor && q.do === "look" && q.at * c.fps <= f);
          if (lookCue && lookCue.do === "look" && lookCue.target !== null && !(typeof lookCue.target === "object" && !Array.isArray(lookCue.target))) continue;
          const p = speaker.pose(f);
          const others = c.actors.filter((a) => a.id !== s.actor && Math.hypot(a.x[f] - speaker.x[f], a.z[f] - speaker.z[f]) < 6);
          const angles = others.map((o) => Math.atan2(o.x[f] - speaker.x[f], o.z[f] - speaker.z[f]));
          const off = (dir: number) => Math.min(...angles.map((a) => Math.abs(angleDelta(dir, a))));
          if (!angles.length || off(p.heading) > 1.05) continue; // not facing anyone
          if (off(p.heading + p.headYaw) > 1.05) bad.push(`frame ${f}: ${s.speaker} faces a listener but looks away ("${s.text}")`);
        }
      }
      expect(bad.slice(0, 6)).toEqual([]);
    });

    it("a single on someone talking shows their face, not the back of their head", () => {
      const bad: string[] = [];
      for (const s of c.subtitles) {
        for (let f = s.from; f < s.to; f += 6) {
          const cam = c.camera(f);
          if ((cam.shot !== "close" && cam.shot !== "medium") || cam.subjects[0] !== s.actor) continue;
          const a = c.actors.find((x) => x.id === s.actor)!;
          const p = a.pose(f);
          const toCam = Math.atan2(cam.pos[0] - a.x[f], cam.pos[2] - a.z[f]);
          const off = Math.abs(angleDelta(p.heading + p.headYaw, toCam));
          if (off > 1.6) bad.push(`frame ${f}: ${s.speaker} seen from ${((off * 180) / Math.PI).toFixed(0)}° behind their gaze ("${s.text}")`);
        }
      }
      expect(bad.slice(0, 6)).toEqual([]);
    });

    it("no shot holds longer than 9 seconds", () => {
      const long: string[] = [];
      let start = 0;
      for (let f = 1; f <= c.frames; f++) {
        const a = c.camera(f - 1);
        const b = f < c.frames ? c.camera(f) : null;
        const cut = !b || a.shot !== b.shot || Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) > 0.5;
        if (!cut) continue;
        if ((f - start) / c.fps > 9) long.push(`${a.shot} from ${(start / c.fps).toFixed(1)}s, ${((f - start) / c.fps).toFixed(1)}s long`);
        start = f;
      }
      expect(long).toEqual([]);
    });

    // Cinematic, not a slideshow of zoom-ins: a good share of shots are
    // locked off, and the camera doesn't creep in on every single cut.
    it("at least a third of the shots are still, and no long runs of pushes", () => {
      const shots: [number, number][] = [];
      let start = 0;
      for (let f = 1; f <= c.frames; f++) {
        const a = c.camera(f - 1);
        const b = f < c.frames ? c.camera(f) : null;
        if (!b || a.shot !== b.shot || Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) > 0.5) {
          shots.push([start, f - 1]);
          start = f;
        }
      }
      // Still: the lens travels less than handheld sway over the whole shot.
      const still = shots.map(([f0, f1]) => {
        const p0 = c.camera(f0).pos;
        let far = 0;
        for (let f = f0; f <= f1; f += 3) far = Math.max(far, Math.hypot(...c.camera(f).pos.map((v, i) => v - p0[i])));
        return far < 0.08;
      });
      let run = 0;
      let longest = 0;
      for (const s of still) longest = Math.max(longest, (run = s ? 0 : run + 1));
      expect({ still: still.filter(Boolean).length, of: shots.length, longestPushRun: longest <= 3 }).toEqual({
        still: Math.max(still.filter(Boolean).length, Math.ceil(shots.length / 3)),
        of: shots.length,
        longestPushRun: true,
      });
    });

    it("story writing (messages, letters, notes) fits inside the scene", () => {
      const cut = c.writingSpans.filter((w) => w.to > c.frames).map((w) => `writing on ${w.on} ends ${((w.to - c.frames) / c.fps).toFixed(1)}s after the scene`);
      expect(cut).toEqual([]);
    });

    // Text in the world has to be read: an insert on the phone, letter or
    // note while it shows, for a second plus a quarter second a word. The
    // same writing in several places (on the desk, then in her hand) and the
    // states of one screen (a voicemail list, then one playing) count together.
    it("every piece of writing is on camera long enough to read", () => {
      const groups = new Map<string, typeof c.writingSpans>();
      for (const w of c.writingSpans) {
        const { progress: _p, ...content } = w.shown(w.from) as Writing & { progress: number };
        const key = JSON.stringify(content, (k, v) => (k === "playing" ? undefined : v));
        groups.set(key, [...(groups.get(key) ?? []), w]);
      }
      const short: string[] = [];
      for (const [key, spans] of groups) {
        let frames = 0;
        for (let f = 0; f < c.frames; f++) {
          const cam = c.camera(f);
          if (cam.shot === "insert" && spans.some((w) => f >= w.from && f < w.to && cam.about === w.on && c.writing(w.on, f) !== null)) frames++;
        }
        const need = 1 + wordsIn(JSON.parse(key) as Writing) / 4;
        if (frames / c.fps < need) short.push(`${key.slice(0, 60)}: on camera ${(frames / c.fps).toFixed(1)}s, needs ${need.toFixed(1)}s`);
      }
      expect(short).toEqual([]);
    });

    it("every line has a generated voice (run: npm run voices)", () => {
      const missing = c.cues.filter((q) => (q.do === "say" || q.do === "hear") && !q.clip).map((q) => (q.do === "say" || q.do === "hear" ? `${q.do === "hear" ? q.voice : q.actor}: ${q.line}` : ""));
      expect(missing).toEqual([]);
    });

    it("every take says its line (checked by speech recognition)", () => {
      const unclear = c.cues
        .filter((q) => (q.do === "say" || q.do === "hear") && q.clip && (q.clip.errors ?? 0) > 1)
        .map((q) => (q.do === "say" || q.do === "hear" ? `"${q.line}" heard as "${q.clip?.heard}"` : ""));
      expect(unclear).toEqual([]);
    });

    it("subtitles are readable: one at a time, not too fast", () => {
      const bad: string[] = [];
      c.subtitles.forEach((s, i) => {
        const cps = s.text.length / ((s.to - s.from) / c.fps);
        if (cps > 17) bad.push(`"${s.text}" reads at ${cps.toFixed(1)} chars/s`);
        if (s.to > c.frames) bad.push(`"${s.text}" runs past the end`);
        const next = c.subtitles[i + 1];
        if (next && next.from < s.to) bad.push(`"${next.text}" starts before "${s.text}" ends`);
      });
      expect(bad).toEqual([]);
    });
  });
}

// Whole episodes: the end card fades in over the last seconds of the last
// scene, and nobody may still be talking under it.
for (const ep of episodes) {
  it(`${ep.id}: the last line ends before the end card`, () => {
    const e = compileEpisode(ep);
    const card = e.frames - Math.round(END_CARD_SECONDS * e.fps);
    expect(e.subtitles.filter((s) => s.to > card).map((s) => `"${s.text}" runs ${((s.to - card) / e.fps).toFixed(1)}s under the end card`)).toEqual([]);
  });
}

describe("script errors are caught at compile time", () => {
  const base = {
    id: "T",
    title: "t",
    part: 0,
    location: square,
    seconds: 10,
    cast: { june: { start: "center" as const } },
    shots: [{ at: 0, type: "wide" as const, camera: "establishing" }],
  };

  it("two lines at once from the same actor", () => {
    const ep = episode({
      ...base,
      cues: [
        { at: 1, actor: "june", do: "say", line: "This is a fairly long first line." },
        { at: 2, actor: "june", do: "say", line: "Second." },
      ],
    });
    expect(() => compile(ep as unknown as Episode)).toThrow(ScriptError);
  });

  it("overlapping gestures (would pop)", () => {
    const ep = episode({
      ...base,
      cues: [
        { at: 1, actor: "june", do: "gesture", name: "wave", seconds: 2 },
        { at: 2, actor: "june", do: "gesture", name: "point" },
      ],
    });
    expect(() => compile(ep as unknown as Episode)).toThrow(/before "wave" has finished/);
  });

  it("an unknown place", () => {
    const ep = { ...base, cues: [{ at: 1, actor: "june", do: "walk", to: "nowhere" }] };
    expect(() => compile(ep as unknown as Episode)).toThrow(/Unknown mark "nowhere"/);
  });

  it("turning on the spot while walking", () => {
    const ep = episode({
      ...base,
      cues: [
        { at: 1, actor: "june", do: "walk", to: "southEdge" },
        { at: 2, actor: "june", do: "face", target: "well" as never },
      ],
    });
    expect(() => compile(ep as unknown as Episode)).toThrow(/while walking/);
  });

  it("writing on a phone nobody is holding", () => {
    const ep = { ...base, cues: [], writing: [{ at: 1, seconds: 2, on: "june", message: { from: "Tobin", body: "Pie?" } }] };
    expect(() => compile(ep as unknown as Episode)).toThrow(/aren't holding one/);
  });

  it("writing on a prop that can't show any", () => {
    const ep = { ...base, cues: [], writing: [{ at: 1, on: "well", note: "Fix me" }] };
    expect(() => compile(ep as unknown as Episode)).toThrow(/not one of .*surfaces/);
  });
});
