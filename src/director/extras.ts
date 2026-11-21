// Background life: villagers going about their day while the story happens.
// Each extra has a routine, and everything is a pure function of time, so the
// same QA (motion, overlap, camera line of sight) runs on them too.

import * as THREE from "three";
import { footprint } from "../characters/body";
import { autoBlink, blendFace, emotions, restPose, type Emotion } from "../characters/expressions";
import type { CharacterLook, CharacterPose, GestureName } from "../characters/types";
import { moveAt, STRIDE_PER_UNIT } from "../engine/locomotion";
import { createPath } from "../engine/path";
import { angleDelta, type Vec2 } from "../lib/geom";
import { mulberry32, smoothstep, wobble } from "../lib/math";
import type { Obstacle } from "../world/layout";
import { route } from "./route";

export type Routine =
  // Walks a closed loop at a steady pace (a stroll, a kid running laps).
  | { kind: "loop"; path: Vec2[]; speed: number; offset?: number; stride?: number }
  // Walks between stops, pausing at each (reading the notice board, window shopping).
  | { kind: "errands"; stops: { at: Vec2; dwell: number; face?: Vec2 }[]; speed: number; offset?: number }
  // Stands talking with a partner: takes turns, laughs, gestures.
  | { kind: "chat"; at: Vec2; partner: Vec2; leads: boolean }
  // Sits (on a bench), looking around now and then.
  | { kind: "sit"; at: Vec2; heading: number; seat: number }
  // Stands and watches the world.
  | { kind: "idle"; at: Vec2; heading: number };

export type Extra = { id: string; look: CharacterLook; routine: Routine };

export type ExtraTrack = {
  id: string;
  look: CharacterLook;
  routine: Routine;
  x: Float64Array;
  z: Float64Array;
  heading: Float64Array;
  phase: Float64Array;
  walk: Float64Array;
  pose: (frame: number) => CharacterPose;
};

const TURN_SECONDS = 0.7;

// Errands: a precomputed cycle of walk legs and dwells.
const errandSchedule = (r: Extract<Routine, { kind: "errands" }>, obstacles: Obstacle[], radius: number, fps: number) => {
  type Leg = { path: ReturnType<typeof createPath>; f0: number; frames: number; dwellFrom: number; dwellTo: number; face?: Vec2 };
  const legs: Leg[] = [];
  let f = 0;
  r.stops.forEach((stop, i) => {
    const next = r.stops[(i + 1) % r.stops.length];
    const path = createPath(route(stop.at, next.at, obstacles, radius));
    const frames = Math.round((path.length / r.speed) * fps + 22);
    const dwellFrom = f;
    const dwellTo = f + Math.round(stop.dwell * fps);
    legs.push({ path, f0: dwellTo, frames, dwellFrom, dwellTo, face: stop.face });
    f = dwellTo + frames;
  });
  return { legs, cycle: f };
};

export const compileExtras = (extras: Extra[], frames: number, fps: number, ground: (x: number, z: number) => number, obstacles: Obstacle[]): ExtraTrack[] =>
  extras.map((e, index) => {
    const x = new Float64Array(frames);
    const z = new Float64Array(frames);
    const heading = new Float64Array(frames);
    const phase = new Float64Array(frames);
    const walk = new Float64Array(frames);
    const r = e.routine;
    const rnd = mulberry32(index * 131 + 7);

    if (r.kind === "loop") {
      const curve = new THREE.CatmullRomCurve3(
        r.path.map(([px, pz]) => new THREE.Vector3(px, 0, pz)),
        true,
        "centripetal",
      );
      const length = curve.getLength();
      for (let f = 0; f < frames; f++) {
        const s = (((r.offset ?? 0) + (r.speed * f) / fps) % length + length) % length;
        const p = curve.getPointAt(s / length);
        const tan = curve.getTangentAt(s / length);
        x[f] = p.x;
        z[f] = p.z;
        heading[f] = Math.atan2(tan.x, tan.z);
        phase[f] = (r.speed * f) / fps * (r.stride ?? STRIDE_PER_UNIT);
        walk[f] = Math.min(1, r.speed / 1.1);
      }
    } else if (r.kind === "errands") {
      const { legs, cycle } = errandSchedule(r, obstacles, footprint(e.look), fps);
      let dist = 0;
      let prev: Vec2 | null = null;
      for (let f = 0; f < frames; f++) {
        const t = (f + Math.round((r.offset ?? 0) * fps)) % cycle;
        const leg = legs.find((l) => t >= l.dwellFrom && t < l.f0 + l.frames) ?? legs[0];
        let px: number;
        let pz: number;
        let h: number;
        if (t < leg.dwellTo) {
          // Dwelling: turn to look at something, then back toward the next leg.
          const [sx, sz] = [leg.path.at(0).x, leg.path.at(0).z];
          const out = leg.path.at(Math.min(0.05, leg.path.length)).heading;
          const look = leg.face ? Math.atan2(leg.face[0] - sx, leg.face[1] - sz) : out;
          const inH = legs[(legs.indexOf(leg) + legs.length - 1) % legs.length].path.at(Infinity).heading;
          const dw = t - leg.dwellFrom;
          const len = leg.dwellTo - leg.dwellFrom;
          const tf = Math.round(TURN_SECONDS * fps);
          const toLook = smoothstep(0, tf, dw);
          const toOut = smoothstep(len - tf, len, dw);
          h = inH + angleDelta(inH, look) * toLook;
          h = h + angleDelta(h, out) * toOut;
          [px, pz] = [sx, sz];
          walk[f] = 0;
        } else {
          const m = moveAt({ startFrame: leg.f0, endFrame: leg.f0 + leg.frames, distance: leg.path.length, accelFrames: 12, decelFrames: 14 }, t);
          const at = leg.path.at(m.distance);
          [px, pz, h] = [at.x, at.z, at.heading];
          walk[f] = m.speed01;
        }
        if (prev) dist += Math.hypot(px - prev[0], pz - prev[1]);
        prev = [px, pz];
        x[f] = px;
        z[f] = pz;
        heading[f] = h;
        phase[f] = dist * STRIDE_PER_UNIT;
      }
    } else {
      const at = r.at;
      const h = r.kind === "chat" ? Math.atan2(r.partner[0] - at[0], r.partner[1] - at[1]) : r.heading;
      x.fill(at[0]);
      z.fill(at[1]);
      heading.fill(h);
    }

    // Conversation rhythm for chatters: alternating turns, the odd laugh.
    const turns: { f0: number; f1: number; talking: boolean; laugh: boolean; gesture?: GestureName }[] = [];
    if (r.kind === "chat") {
      let f = 0;
      let mine = r.leads;
      while (f < frames) {
        const len = Math.round((1.6 + rnd() * 2.4) * fps);
        const laugh = rnd() < 0.25;
        const gesture = mine && rnd() < 0.45 ? (["shrug", "handToChest", "point", "think"] as GestureName[])[Math.floor(rnd() * 4)] : undefined;
        turns.push({ f0: f, f1: f + len, talking: mine, laugh, gesture });
        f += len + Math.round(0.25 * fps);
        mine = !mine;
      }
    }

    const pose = (frame: number): CharacterPose => {
      const f = Math.max(0, Math.min(frames - 1, Math.round(frame)));
      const t = f / fps;
      let talk = 0;
      let face = emotions.neutral;
      let gesture: CharacterPose["gesture"] = { name: "idle", weight: 0, time: 0 };
      let headYaw = wobble(t * 0.35, index + 3) * 0.35; // looking around
      if (r.kind === "chat") {
        headYaw = wobble(t * 0.3, index) * 0.08;
        const turn = turns.find((q) => f >= q.f0 && f < q.f1);
        if (turn?.talking) {
          const syll = 0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 4.1);
          const gap = wobble(t * 1.7, index + 11) > -0.4 ? 1 : 0; // little pauses between words
          talk = syll * gap * smoothstep(turn.f0, turn.f0 + 4, f) * (1 - smoothstep(turn.f1 - 5, turn.f1, f));
        }
        if (turn?.laugh) {
          const k = smoothstep(turn.f1 - 30, turn.f1 - 20, f) * (1 - smoothstep(turn.f1 - 4, turn.f1 + 6, f));
          face = blendFace(emotions.happy, emotions.joyful, k);
        } else face = emotions.happy;
        if (turn?.gesture) {
          const w = smoothstep(turn.f0 + 6, turn.f0 + 14, f) * (1 - smoothstep(turn.f1 - 12, turn.f1 - 4, f));
          gesture = { name: turn.gesture, weight: w, time: (f - turn.f0) / fps };
        }
      }
      const emo: Emotion = r.kind === "sit" ? "neutral" : "happy";
      const seated = r.kind === "sit";
      return restPose({
        position: [x[f], seated ? r.seat - 0.3 * e.look.build.height + 0.02 : ground(x[f], z[f]), z[f]],
        heading: heading[f],
        walkPhase: phase[f],
        walk: walk[f],
        headYaw: walk[f] > 0.2 ? 0 : headYaw,
        headPitch: wobble(t * 0.25, index + 5) * 0.05,
        blink: autoBlink(f, fps, index * 5 + 2),
        talk,
        face: r.kind === "chat" ? face : emotions[emo],
        gesture,
        time: t + index * 1.3,
        sit: seated ? 1 : 0,
      });
    };

    return { id: e.id, look: e.look, routine: r, x, z, heading, phase, walk, pose };
  });
