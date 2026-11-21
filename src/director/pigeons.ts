// A small flock of pigeons. They peck around the cobbles, scatter to a
// rooftop when someone walks too close, wait, then drift back down
// somewhere else. Simulated once per episode (deterministic), reacting to
// every walker: cast and villagers alike.

import type { Vec2 } from "../lib/geom";
import { mulberry32, smoothstep } from "../lib/math";
import type { Vec3 } from "../world/layout";

export type Flock = { count: number; home: { c: Vec2; r: number }; perches: Vec3[]; seed?: number };

export type PigeonFrame = { pos: Vec3; heading: number; flying: boolean; peck: number; flap: number };
export type PigeonTrack = { frames: PigeonFrame[]; takeoffs: number[] };

type Walker = { x: Float64Array; z: Float64Array };

const SCARE = 1.4; // metres
const FLY_UP = 1.1; // seconds
const FLY_DOWN = 1.6;

export const simulateFlock = (flock: Flock, walkers: Walker[], frames: number, fps: number, ground: (x: number, z: number) => number): PigeonTrack[] => {
  const rnd = mulberry32(flock.seed ?? 77);
  const homeSpot = (): Vec2 => {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * flock.home.r;
    return [flock.home.c[0] + Math.cos(a) * r, flock.home.c[1] + Math.sin(a) * r];
  };
  const nearest = (p: Vec2, f: number) => Math.min(Infinity, ...walkers.map((w) => Math.hypot(w.x[f] - p[0], w.z[f] - p[1])));

  return Array.from({ length: flock.count }, (_, i) => {
    const out: PigeonFrame[] = [];
    const takeoffs: number[] = [];
    let spot = homeSpot();
    let heading = rnd() * Math.PI * 2;
    type State =
      | { kind: "ground"; at: Vec2; since: number }
      | { kind: "fly"; from: Vec3; to: Vec3; f0: number; n: number; landing: boolean }
      | { kind: "perch"; at: Vec3; until: number };
    let s: State = { kind: "ground", at: spot, since: 0 };
    const phase = rnd() * 10;
    const perch = flock.perches[i % flock.perches.length];
    const perchSpot = (): Vec3 => [perch[0] + (rnd() - 0.5) * 0.8, perch[1], perch[2] + (rnd() - 0.5) * 0.15];

    for (let f = 0; f < frames; f++) {
      const t = f / fps;
      if (s.kind === "ground") {
        // A little wander: hop to nearby points now and then.
        const hop = Math.floor((t + phase) / 2.3);
        const hr = mulberry32(i * 1000 + hop);
        const target: Vec2 = [s.at[0] + (hr() - 0.5) * 0.5, s.at[1] + (hr() - 0.5) * 0.5];
        const k = smoothstep(0, 0.25, ((t + phase) % 2.3) / 2.3);
        spot = [s.at[0] + (target[0] - s.at[0]) * k * 0.4, s.at[1] + (target[1] - s.at[1]) * k * 0.4];
        heading = Math.atan2(target[0] - s.at[0], target[1] - s.at[1]);
        if (nearest(spot, f) < SCARE) {
          const from: Vec3 = [spot[0], ground(spot[0], spot[1]), spot[1]];
          s = { kind: "fly", from, to: perchSpot(), f0: f, n: Math.round(FLY_UP * fps), landing: false };
          takeoffs.push(f);
        }
      }
      if (s.kind === "fly") {
        const k = (f - s.f0) / s.n;
        if (k >= 1) {
          if (s.landing) s = { kind: "ground", at: [s.to[0], s.to[2]], since: f };
          else s = { kind: "perch", at: s.to, until: f + Math.round((5 + rnd() * 6) * fps) };
        }
      }
      if (s.kind === "perch" && f >= s.until) {
        const to = homeSpot();
        if (nearest(to, f) > SCARE * 2) {
          s = { kind: "fly", from: s.at, to: [to[0], ground(to[0], to[1]), to[1]], f0: f, n: Math.round(FLY_DOWN * fps), landing: true };
        } else s = { ...s, until: f + fps }; // someone's there; wait a moment
      }

      if (s.kind === "fly") {
        const k = smoothstep(0, 1, (f - s.f0) / s.n);
        const lift = Math.sin(Math.PI * k) * (s.landing ? 0.6 : 1.0);
        const pos: Vec3 = [s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k + lift, s.from[2] + (s.to[2] - s.from[2]) * k];
        heading = Math.atan2(s.to[0] - s.from[0], s.to[2] - s.from[2]);
        out.push({ pos, heading, flying: true, peck: 0, flap: t * 22 });
      } else if (s.kind === "perch") {
        out.push({ pos: s.at, heading: heading + Math.sin(t * 0.7 + phase) * 0.6, flying: false, peck: 0, flap: 0 });
      } else {
        const peck = Math.max(0, Math.sin((t + phase) * 5.5)) ** 4 * (Math.sin((t + phase) * 0.9) > 0 ? 1 : 0);
        out.push({ pos: [spot[0], ground(spot[0], spot[1]), spot[1]], heading, flying: false, peck, flap: 0 });
      }
    }
    return { frames: out, takeoffs };
  });
};
