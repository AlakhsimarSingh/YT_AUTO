// Lantern Hill: the round top of the hill above Willowmere, an old oak on
// the crest hung with lanterns, a bench, and the whole valley below: the
// village's lit windows, the millpond, the lane. The festival ends up here.
// Pure data; HillSet.tsx draws it. Looking from the crest, the valley is toward -z.

import { noise2, smoothstep } from "../../lib/math";
import type { Vec2 } from "../../lib/geom";
import type { Obstacle, Vec3 } from "../layout";
import type { Location } from "./types";

export const CREST_R = 4.2; // the flat top
export const OAK: Vec2 = [2.3, -0.3];
export const POSTS: Vec2[] = [
  [-3.3, -2.1],
  [-1.6, 2.4],
  [3.4, 2.6],
];
export const BENCH: { at: Vec2; heading: number } = { at: [-2.3, -1.2], heading: Math.PI + 0.35 };
export const VALLEY_FLOOR = -10;

// The crest is flat; the hill falls away steeply toward the valley (-z), more
// gently behind (+z, the path up); beyond the valley the far ridge rises again.
export const hillGround = (x: number, z: number) => {
  const r = Math.hypot(x * 0.85, z);
  const off = Math.max(0, r - CREST_R);
  const slope = -0.09 * off * off * (z < 0 ? 1 : 0.35) - off * 0.1;
  const valley = smoothstep(-3, -15, z) * (1 - smoothstep(-36, -46, z));
  const ridge = smoothstep(-36, -50, z) * (2 + noise2(x * 0.1, 3) * 3);
  const sides = smoothstep(18, 40, Math.abs(x)) * 3;
  const base = Math.max(slope, VALLEY_FLOOR + 0.3) * (1 - valley) + VALLEY_FLOOR * valley;
  return base + ridge + sides + noise2(x * 0.7, z * 0.7) * 0.08;
};

// The village down in the valley: rooftops and windows, a church, the pond.
export const VILLAGE: { at: Vec2; w: number; d: number; rot: number }[] = [
  { at: [-8, -22], w: 3, d: 2.6, rot: 0.3 },
  { at: [-4, -24], w: 2.8, d: 2.4, rot: -0.1 },
  { at: [-1, -21], w: 3.2, d: 2.6, rot: 0.15 },
  { at: [3, -23], w: 2.6, d: 2.2, rot: -0.25 },
  { at: [6.5, -21.5], w: 3, d: 2.4, rot: 0.4 },
  { at: [10, -24.5], w: 2.6, d: 2.2, rot: -0.2 },
  { at: [-11.5, -26], w: 2.8, d: 2.2, rot: 0.1 },
  { at: [-6, -28], w: 3.2, d: 2.8, rot: -0.3 },
  { at: [0.5, -27], w: 3, d: 2.4, rot: 0.05 },
  { at: [5, -28.5], w: 2.8, d: 2.4, rot: 0.35 },
  { at: [9, -29], w: 2.6, d: 2.2, rot: -0.1 },
  { at: [-2.5, -31], w: 2.8, d: 2.4, rot: 0.2 },
];
export const CHURCH: Vec3 = [-3.5, VALLEY_FLOOR, -26];
export const POND: Vec3 = [7, VALLEY_FLOOR + 0.05, -33];

export const hill = {
  id: "hill",
  name: "Lantern Hill",
  floor: "path",
  ground: hillGround,
  obstacles: [
    { name: "oak", kind: "circle", c: OAK, r: 0.5 },
    ...POSTS.map((c, i) => ({ name: `lantern post ${i + 1}`, kind: "circle" as const, c, r: 0.08 })),
    { name: "bench", kind: "box", c: BENCH.at, half: [0.75, 0.25], height: 0.5 },
    // Nobody walks off the edge.
    { name: "the drop", kind: "box", c: [0, -10.2], half: [20, 3.9] },
  ] satisfies Obstacle[],
  marks: {
    // At the edge of the crest, side by side, looking down at the village.
    edgeWest: { at: [-0.75, -2.55], heading: Math.PI },
    edgeEast: { at: [0.15, -2.55], heading: Math.PI },
    // In front of the bench, facing the view.
    bench: { at: [BENCH.at[0] - 0.17, BENCH.at[1] - 0.5], heading: Math.PI + 0.35 },
    underOak: { at: [1.45, 0.45], heading: -2.3 },
    // Face to face on the crest.
    crestNorth: { at: [0.3, 0.8], heading: Math.PI },
    crestSouth: { at: [0.3, -0.25], heading: 0 },
    // Coming up the path from the village side.
    path: { at: [0.9, 7.5], heading: Math.PI },
  },
  cameras: {
    // Behind them, over their shoulders, down at the lit village.
    establishing: { pos: [-0.15, 2.7, 1.5], look: [-0.35, -4.2, -18], fov: 44 },
    // In front of them, from just down the slope: faces, the oak and its lanterns above.
    faces: { pos: [-0.3, 0.35, -5.9], look: [-0.3, 1.5, -2.4], fov: 38 },
    // High and wide: the hilltop small against the whole valley.
    valley: { pos: [-6.5, 5.2, 6.5], look: [1.0, -3.5, -14], fov: 50 },
  },
} satisfies Location;
