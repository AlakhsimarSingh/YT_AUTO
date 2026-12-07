// Shot framing. Each shot type computes the camera from the actors'
// positions on that frame, so blocking changes never break the framing.
// Everything is tuned for vertical 9:16 (Shorts / Reels).
//
// Unless a script pins the angle, a shot tries a few camera angles and keeps
// the first one with a clear line of sight to its subject: no framing a face
// through the well, a wall or a tree.

import type { CastId } from "../characters/cast";
import { heldView } from "../characters/body";
import type { CharacterLook, CharacterPose } from "../characters/types";
import { obstacleDistance } from "../engine/collision";
import type { Vec2 } from "../lib/geom";
import { easeInOutSine, wobble } from "../lib/math";
import type { Obstacle, Vec3 } from "../world/layout";
import type { Location } from "../world/locations/types";
import type { Place, Shot } from "./types";

export type CameraFrame = {
  shot: Shot<string, CastId>["type"];
  subjects: CastId[]; // who the shot is about (they may fill the frame; anyone else mustn't block them)
  about?: string; // an insert: the mark it's on, or the actor whose held item it's on
  pos: Vec3;
  look: Vec3;
  fov: number;
  roll: number;
  focus: Vec3;
  focusRange: number;
  bokeh: number;
};

type ActorLike = {
  look: CharacterLook;
  x: Float64Array;
  z: Float64Array;
  heading: Float64Array;
  pose?: (f: number) => CharacterPose;
};

export type ShotContext = {
  f: number;
  f0: number;
  f1: number;
  fps: number;
  aspect: number; // width / height
  actors: Map<CastId, ActorLike>;
  location: Location;
  place: (p: Place<string>) => Vec2;
  ground: (x: number, z: number) => number;
};

const FOV = 36;

export const headHeight = (look: CharacterLook) => 0.76 * look.build.height + 0.25 * look.build.head;

// How much of the frame's width a head covers, seen from `pos` looking at
// `look` (0..1). Our heads are big: in a vertical frame a near head can fill
// half the picture, which reads as a black blob, not a shoulder.
export const HEAD_WIDTH = 0.27 * 1.15; // radius, hair included, at head scale 1
export const headCoverage = (pos: Vec3, look: Vec3, head: Vec3, radius: number, fov: number, aspect: number) => {
  const f = [look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]];
  const fl = Math.hypot(f[0], f[1], f[2]) || 1;
  const fw = [f[0] / fl, f[1] / fl, f[2] / fl];
  const rl = Math.hypot(fw[2], fw[0]) || 1;
  const right = [-fw[2] / rl, 0, fw[0] / rl];
  const v = [head[0] - pos[0], head[1] - pos[1], head[2] - pos[2]];
  const depth = v[0] * fw[0] + v[1] * fw[1] + v[2] * fw[2];
  if (depth <= 0.05) return 0;
  const lat = v[0] * right[0] + v[2] * right[2];
  const halfW = depth * Math.tan(((fov * Math.PI) / 180) / 2) * aspect;
  const lo = Math.max(-halfW, lat - radius);
  const hi = Math.min(halfW, lat + radius);
  return Math.max(0, hi - lo) / (2 * halfW);
};
// An over-the-shoulder's near head: enough to say whose shoulder, never the picture.
export const OTS_MAX_COVERAGE = 0.3;
export const obstacleHeight = (o: Obstacle) => o.height ?? (o.kind === "box" ? 3.5 : 1.5);

// Is the camera somewhere solid, or is the subject hidden behind something?
export const lineOfSightBlocked = (cam: Vec3, target: Vec3, obstacles: Obstacle[]) => {
  for (const o of obstacles) {
    if (obstacleDistance(o, [cam[0], cam[2]]) < 0.25 && cam[1] < obstacleHeight(o) + 0.3) return true;
  }
  const len = Math.hypot(target[0] - cam[0], target[1] - cam[1], target[2] - cam[2]);
  const n = Math.ceil(len / 0.1);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    if (len * (1 - k) < 0.35) break; // the subject's own body
    const p: Vec3 = [cam[0] + (target[0] - cam[0]) * k, cam[1] + (target[1] - cam[1]) * k, cam[2] + (target[2] - cam[2]) * k];
    for (const o of obstacles) {
      if (p[1] < obstacleHeight(o) && obstacleDistance(o, [p[0], p[2]]) < 0.02) return true;
    }
  }
  return false;
};

// `also`: other points that must be visible too (the second face in a two-shot).
// How many obstacles stand in the frame between the lens and a subject,
// whatever their height relative to the face (a fence below the eyeline still
// clutters the frame). Legal, but ugly. The frame widens with distance, so
// a fence post 3 m out on a long lens counts as much as one at arm's length.
const FRAME_HALF_WIDTH = 0.18; // tan(half horizontal fov) for a 36° lens in 9:16
const FRAME_HALF_HEIGHT = 0.33;
const clutter = (cam: Vec3, target: Vec3, obstacles: Obstacle[]) => {
  let n = 0;
  const len = Math.hypot(target[0] - cam[0], target[2] - cam[2]);
  for (const o of obstacles) {
    for (let t = 0.2; t < len - 0.4; t += 0.1) {
      const k = t / len;
      const lineY = cam[1] + (target[1] - cam[1]) * k;
      if (obstacleHeight(o) < lineY - (0.1 + FRAME_HALF_HEIGHT * t)) continue; // below the frame
      const reach = Math.min(0.6, 0.1 + FRAME_HALF_WIDTH * t * 0.8);
      if (obstacleDistance(o, [cam[0] + (target[0] - cam[0]) * k, cam[2] + (target[2] - cam[2]) * k]) < reach) {
        n++;
        break;
      }
    }
  }
  return n;
};

type Framing = { pos: Vec3; look: Vec3; focus: Vec3; also?: Vec3[] };

// First candidate whose framing stays clear through the whole shot (of
// scenery, and of `people` who aren't in the shot).
// `cost`: a per-frame penalty for a candidate in itself (an angle that only
// half shows the face), weighed against clutter.
const firstClear = <T>(
  candidates: T[],
  frame: (c: T, f: number) => Framing,
  ctx: ShotContext,
  people: (f: number) => Obstacle[] = () => [],
  cost: (c: T) => number = () => 0,
): T => {
  const probe: number[] = [];
  for (let f = ctx.f0; f < ctx.f1; f += 6) probe.push(f);
  probe.push(Math.max(ctx.f0, ctx.f1 - 1));
  // Score: frames where a face is hidden (must be zero), then clutter (low
  // fences and bushes between lens and faces: legal, but ugly).
  let best = candidates[0];
  let bestScore = Infinity;
  for (const c of candidates) {
    let score = 0;
    for (const f of probe) {
      score += cost(c);
      const fr = frame(c, f);
      const obs = [...ctx.location.obstacles, ...people(f)];
      const targets = [fr.focus, ...(fr.also ?? [])];
      if (targets.some((target) => lineOfSightBlocked(fr.pos, target, obs))) score += 1000;
      score += targets.reduce((n, target) => n + clutter(fr.pos, target, ctx.location.obstacles), 0);
    }
    if (score === 0) return c;
    if (score < bestScore) [best, bestScore] = [c, score];
  }
  return best; // nothing fully clear: the QA test will say so
};

const ANGLES = [0.45, -0.45, 0.85, -0.85, 0.2, -0.2, 1.25, -1.25, 1.7, -1.7];

export const cameraFor = (shot: Shot<string, CastId>, c: ShotContext): CameraFrame => {
  const k = (f: number) => easeInOutSine((f - c.f0) / Math.max(1, c.f1 - c.f0));
  const t = c.f / c.fps;
  // A still shot is locked off: no push and no handheld.
  const push = (amount: number, f: number) => 1 - (shot.still ? 0 : amount) * k(f);
  // Gentle handheld: a couple of centimetres, never enough to read as shake.
  const sway = shot.still ? 0 : 1;
  const hand: Vec3 = [wobble(t * 0.7, 1) * 0.02 * sway, wobble(t * 0.6, 2) * 0.015 * sway, wobble(t * 0.5, 3) * 0.02 * sway];
  const roll = wobble(t * 0.45, 4) * 0.004 * sway + (shot.dutch ?? 0);

  const subjects: CastId[] =
    shot.type === "medium" || shot.type === "close"
      ? [shot.actor]
      : shot.type === "two"
        ? shot.actors
        : shot.type === "ots"
          ? [shot.over, shot.toward]
          : shot.type === "wide" && shot.follow
            ? [shot.follow]
            : shot.type === "insert" && typeof shot.target === "object" && !Array.isArray(shot.target)
              ? [shot.target.actor]
              : [];
  // Everyone not in the shot is an obstacle the camera mustn't look through.
  const extrasAt = (f: number): Obstacle[] =>
    [...c.actors.entries()]
      .filter(([id]) => !subjects.includes(id))
      .map(([id, a]) => ({ name: id, kind: "circle" as const, c: [a.x[f], a.z[f]] as Vec2, r: 0.3, height: headHeight(a.look) + 0.3 }));
  const actorAt = (id: CastId, f: number) => {
    const a = c.actors.get(id)!;
    const x = a.x[f];
    const z = a.z[f];
    // Seated actors sit lower than the ground: frame where they actually are.
    const y = a.pose ? a.pose(f).position[1] : c.ground(x, z);
    return { a, x, z, y, head: y + headHeight(a.look) };
  };
  const out = (fr: Framing, focusRange: number, bokeh = 3.4, fov = FOV): CameraFrame => ({
    shot: shot.type,
    subjects,
    about: shot.type !== "insert" ? undefined : typeof shot.target === "string" ? shot.target : !Array.isArray(shot.target) ? shot.target.actor : undefined,
    pos: [fr.pos[0] + hand[0], fr.pos[1] + hand[1], fr.pos[2] + hand[2]],
    look: fr.look,
    fov,
    roll,
    focus: fr.focus,
    focusRange,
    bokeh,
  });

  switch (shot.type) {
    case "wide": {
      const cam = c.location.cameras[shot.camera];
      if (!cam) throw new Error(`Unknown camera "${shot.camera}" in ${c.location.name}`);
      const p = push(shot.push ?? 0.1, c.f);
      const pos: Vec3 = [
        cam.look[0] + (cam.pos[0] - cam.look[0]) * p,
        cam.look[1] + (cam.pos[1] - cam.look[1]) * p,
        cam.look[2] + (cam.pos[2] - cam.look[2]) * p,
      ];
      if (!shot.follow) return out({ pos, look: cam.look, focus: cam.look }, 8, 1.6, cam.fov ?? FOV);
      // Pan (don't move) to keep an actor in frame, chest height.
      const { a, x, z, y } = actorAt(shot.follow, c.f);
      const chest: Vec3 = [x, y + 0.62 * a.look.build.height, z];
      return out({ pos, look: chest, focus: chest }, 4, 1.8, cam.fov ?? FOV);
    }
    case "insert": {
      if (typeof shot.target === "object" && !Array.isArray(shot.target)) {
        // What they're holding. The lens is placed from where the item is
        // once the shot has settled (half a second in), then stays: the
        // hand moves a little in the frame, as a real hand would.
        const who = shot.target.actor;
        const holder = c.actors.get(who)!;
        const at = (f: number) => (holder.pose ? heldView(holder.look, holder.pose(f)) : null);
        const lock = Math.min(c.f1 - 1, c.f0 + Math.round(c.fps / 2));
        const v0 = at(lock);
        if (!v0) throw new Error(`Insert at frame ${lock} on what ${who} is holding, but they're holding nothing`);
        const v = at(c.f) ?? v0; // put down just before the cut: hold the framing
        // Looking down on the screen, tipped out from its facing (`from`,
        // radians) toward the outside of the holding hand: the reader's big
        // head stays out of the lens, beside it.
        const from = shot.from ?? 0.55;
        const h = holder.pose!(lock).heading;
        const outward: Vec3 = [v0.side * Math.cos(h), 0, -v0.side * Math.sin(h)]; // the hand's side, in the world
        const dir: Vec3 = [v0.face[0] * Math.cos(from) + outward[0] * Math.sin(from), v0.face[1] * Math.cos(from), v0.face[2] * Math.cos(from) + outward[2] * Math.sin(from)];
        const n = Math.hypot(...dir);
        for (let i = 0; i < 3; i++) dir[i] /= n;
        const d = (shot.dist ?? 0.42) * push(shot.push ?? 0.15, c.f);
        const pos: Vec3 = [v0.p[0] + dir[0] * d, v0.p[1] + dir[1] * d, v0.p[2] + dir[2] * d];
        // Roll the lens so the phone stands upright in the frame (the words
        // read level), however it's lying in the hand.
        const f: Vec3 = [v0.p[0] - pos[0], v0.p[1] - pos[1], v0.p[2] - pos[2]];
        const r: Vec3 = [-f[2], 0, f[0]]; // forward x world up
        const u: Vec3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; // right x forward
        const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const level = -Math.atan2(dot(v0.up, r) / Math.hypot(...r), dot(v0.up, u) / Math.hypot(...u));
        return { ...out({ pos, look: v.p, focus: v.p }, 0.18, 4.2, 32), roll: roll + level };
      }
      const [x, z] = c.place(shot.target);
      const y = shot.height ?? c.ground(x, z) + 0.75;
      const from = shot.from ?? 0;
      const d = (shot.dist ?? 0.9) * push(shot.push ?? 0.25, c.f);
      const target: Vec3 = [x, y, z];
      // Default: d back and a little above, looking down. With `elevation`, d is
      // the distance along that angle (~1.5 is top-down, negative looks up).
      const flat = shot.elevation === undefined ? d : d * Math.cos(shot.elevation);
      const rise = shot.elevation === undefined ? d * 0.42 : d * Math.sin(shot.elevation);
      return out({ pos: [x + Math.sin(from) * flat, y + rise, z + Math.cos(from) * flat], look: target, focus: target }, 0.35, 4.2, 32);
    }
    case "medium":
    case "close": {
      const close = shot.type === "close";
      // In 9:16 the frame's width is the limit: a close-up needs ~2 m to fit a
      // head on the standard lens. Nearer than that (a small room), the lens
      // widens to keep the same framing.
      const standard = close ? 2.0 : 2.6;
      const dist = shot.dist ?? standard;
      const fov = (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * (standard / dist)) * 180) / Math.PI;
      const pushAmt = shot.push ?? 0.08;
      // Angle locked to where the actor has settled ~1s into the shot, so a
      // cut that lands mid-turn still ends up facing them. It follows their
      // gaze (body + head), so a face turned to read something isn't filmed
      // from behind.
      const subject = c.actors.get(shot.actor)!;
      const lock = Math.min(c.f1 - 1, c.f0 + c.fps);
      const heading0 = subject.heading[lock] + (subject.pose ? subject.pose(lock).headYaw : 0);
      const frame = (side: number, f: number): Framing => {
        const { a, x, z, y, head } = actorAt(shot.actor, f);
        // Angle fixed at the shot's start so a turning actor doesn't swing the camera.
        const dir = heading0 + side;
        const d = dist * push(pushAmt, f);
        const h = a.look.build.height;
        const lookY = close ? head - 0.22 : y + 0.66 * h;
        // Low (elevation < 0) looks up at them; high looks down.
        const camY = shot.elevation === undefined ? (close ? head + 0.02 : y + 0.95 * h) : lookY + d * Math.tan(shot.elevation);
        return {
          pos: [x + Math.sin(dir) * d, camY, z + Math.cos(dir) * d],
          look: [x, lookY, z],
          focus: [x, head, z],
        };
      };
      // Wide angles lose the face: only worth it when the front is badly cluttered.
      const side = shot.side ?? firstClear(ANGLES, frame, c, extrasAt, (a) => (Math.abs(a) > 1 ? 3 : 0));
      return out(frame(side, c.f), close ? 0.7 : 1.3, 3.4, fov);
    }
    case "two": {
      const A0 = actorAt(shot.actors[0], c.f0);
      const B0 = actorAt(shot.actors[1], c.f0);
      // Perpendicular to the line between them, on the side chosen at the
      // first frame (default: the +z, audience side), kept for the whole shot.
      const n0: Vec2 = [-(B0.z - A0.z), B0.x - A0.x];
      const s0 = n0[1] >= 0 ? 1 : -1;
      const hfov = 2 * Math.atan(Math.tan(((FOV * Math.PI) / 180) / 2) * c.aspect);
      // Candidate: [angle off the perpendicular, which side of the pair].
      const frame = ([ang, sideSign]: [number, number], f: number): Framing => {
        const ref: Vec2 = [n0[0] * s0 * sideSign, n0[1] * s0 * sideSign];
        const A = actorAt(shot.actors[0], f);
        const B = actorAt(shot.actors[1], f);
        const mid: Vec3 = [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2];
        const sep = Math.hypot(B.x - A.x, B.z - A.z) || 1;
        let n: Vec2 = [-(B.z - A.z), B.x - A.x];
        if (n[0] * ref[0] + n[1] * ref[1] < 0) n = [-n[0], -n[1]];
        const nl = Math.hypot(n[0], n[1]) || 1;
        // Staggered: rotate toward the second actor so they're near the lens.
        const dir: Vec2 = [(n[0] / nl) * Math.cos(ang) + ((B.x - A.x) / sep) * Math.sin(ang), (n[1] / nl) * Math.cos(ang) + ((B.z - A.z) / sep) * Math.sin(ang)];
        const d = Math.max(2.6, (sep * Math.cos(ang) + 1.0) / (2 * Math.tan(hfov / 2))) * push(shot.push ?? 0.06, f);
        const h = Math.max(A.a.look.build.height, B.a.look.build.height);
        return {
          pos: [mid[0] + dir[0] * d, mid[1] + 1.1 * h, mid[2] + dir[1] * d],
          look: [mid[0], mid[1] + 0.68 * h, mid[2]],
          focus: [A.x, A.head, A.z], // the first actor is the one facing us
          also: [[B.x, B.head, B.z]],
        };
      };
      const base = shot.angle ?? 0.85;
      const sides = shot.side ? [shot.side] : [1, -1];
      const angles = shot.angle !== undefined ? [base] : [base, base * 0.6, base * 1.25, base * 0.3];
      const pick = firstClear(sides.flatMap((s) => angles.map((a) => [a, s] as [number, number])), frame, c, extrasAt);
      const A = actorAt(shot.actors[0], c.f);
      const B = actorAt(shot.actors[1], c.f);
      return out(frame(pick, c.f), Math.max(1.6, Math.hypot(B.x - A.x, B.z - A.z)), 2.6);
    }
    case "ots": {
      const frame = ([sideOff, backDist]: [number, number], f: number): Framing => {
        const O = actorAt(shot.over, f);
        const T = actorAt(shot.toward, f);
        const l = Math.hypot(O.x - T.x, O.z - T.z) || 1;
        const ux = (O.x - T.x) / l;
        const uz = (O.z - T.z) / l;
        // Far enough back that the near shoulder only frames the edge of the
        // shot; closer in (and higher) when there's a wall behind them.
        const back = backDist * push(shot.push ?? 0.05, f);
        return {
          pos: [O.x + ux * back - uz * sideOff, O.head + 0.12 + (1.6 - backDist) * 0.25, O.z + uz * back + ux * sideOff],
          look: [T.x, T.head - 0.15, T.z],
          focus: [T.x, T.head, T.z],
        };
      };
      const all: [number, number][] = [];
      for (const back of [1.6, 2.1, 1.15, 0.8]) for (const side of [0.55, -0.55, 0.75, -0.75, 0.95, -0.95, 0.35, -0.35]) all.push([side, back]);
      // Only framings where the near head is a shoulder at the edge, not half the frame.
      const settle = Math.min(c.f1 - 1, c.f0 + Math.round(c.fps / 2));
      const O = c.actors.get(shot.over)!;
      const covers = (o: [number, number]) => {
        const fr = frame(o, settle);
        const at = actorAt(shot.over, settle);
        return headCoverage(fr.pos, fr.look, [at.x, at.head - 0.1, at.z], HEAD_WIDTH * O.look.build.head, FOV, c.aspect);
      };
      const good = all.filter((o) => covers(o) <= OTS_MAX_COVERAGE);
      return out(frame(firstClear(good.length ? good : all, frame, c, extrasAt), c.f), 1.0);
    }
  }
};
