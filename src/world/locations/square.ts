// The village square: cobbled plaza around the old well, with June's bakery
// (the Crumb & Kettle) on the north side. Pure data; SquareSet.tsx draws it.

import { villager } from "../../characters/villagers";
import { polylineDistance, type Vec2 } from "../../lib/geom";
import { smoothstep } from "../../lib/math";
import type { Obstacle, Vec3 } from "../layout";
import { groundHeight } from "../terrain";
import type { Location } from "./types";

export const PLAZA_R = 6.2;

export const bakery = { position: [3.2, 0, -6.0] as Vec3, width: 4.4, depth: 3.0, doorX: 1.1, displayX: -0.75 };
export const bakeryFront = bakery.position[2] + bakery.depth / 2; // z of the front wall
export const well = { at: [-1.4, -0.6] as Vec2, r: 0.72 };
export const houses = [
  { position: [-4.4, 0, -7.4] as Vec3, width: 3.6, depth: 3.0, rotationY: 0.12, colors: { wall: "#e9d6bc", roof: "#7d8fa8", roofDark: "#5a6b82" } },
  { position: [-9.0, 0, -1.2] as Vec3, width: 3.4, depth: 2.8, rotationY: Math.PI / 2, colors: { wall: "#f0dcc8", roof: "#8f6a4a", roofDark: "#6a4c34" } },
];
export const noticeBoard = { at: [-4.5, -2.4] as Vec2, rotationY: 0.55 };
export const lampPosts: Vec2[] = [
  [-3.4, 3.4],
  [5.6, 1.8],
];
export const benches = [{ at: [4.4, 3.6] as Vec2, rotationY: -0.5 }];
export const squareTrees = [
  { position: [8.6, 0, -2.5] as Vec3, scale: 1.1, seed: 3 },
  { position: [-7.6, 0, 5.2] as Vec3, scale: 1.0, seed: 11 },
  { position: [8.2, 0, 6.2] as Vec3, scale: 0.9, seed: 17 },
];
export const crates: { at: Vec2; s: number; rot: number }[] = [
  { at: [6.65, -4.0], s: 0.42, rot: 0.2 },
  { at: [6.35, -3.4], s: 0.34, rot: -0.3 },
];
export const planters: Vec2[] = [
  [5.75, -4.15],
  [1.15, -4.05],
];

// Dirt lanes leaving the plaza.
export const lanes: Vec2[][] = [
  [
    [0.8, 5.6],
    [1.4, 9],
    [2.4, 16],
  ],
  [
    [-5.8, 1.6],
    [-10, 2.6],
    [-18, 3.2],
  ],
];
export const laneDistance = (x: number, z: number) => Math.min(...lanes.map((l) => polylineDistance(l)(x, z)));

// Flat inside the plaza, blending into the rolling terrain outside it.
export const squareGround = (x: number, z: number) => groundHeight(x, z) * smoothstep(PLAZA_R - 0.5, PLAZA_R + 3, Math.hypot(x, z));

const houseBox = (h: (typeof houses)[number], i: number): Obstacle => {
  const across = Math.abs(Math.sin(h.rotationY)) > 0.7;
  const hw = (h.width + 0.2) / 2;
  const hd = (h.depth + 0.2) / 2;
  return { name: `house ${i + 1}`, kind: "box", c: [h.position[0], h.position[2]], half: across ? [hd, hw] : [hw, hd] };
};

export const square = {
  id: "square",
  name: "Village square",
  floor: "cobbles",
  ground: squareGround,
  obstacles: [
    { name: "bakery", group: "bakery", kind: "box", c: [bakery.position[0], bakery.position[2]], half: [(bakery.width + 0.2) / 2, (bakery.depth + 0.2) / 2] },
    { name: "bakery step", group: "bakery", height: 0.2, kind: "box", c: [bakery.position[0] + bakery.doorX, bakeryFront + 0.38], half: [0.6, 0.3] },
    { name: "bakery sill", group: "bakery", height: 0.8, kind: "box", c: [bakery.position[0] + bakery.displayX, bakeryFront + 0.25], half: [0.93, 0.2] },
    { name: "chalkboard", group: "bakery", height: 0.9, kind: "circle", c: [bakery.position[0] + bakery.doorX + 0.85, bakeryFront + 0.75], r: 0.3 },
    { name: "well", height: 2.3, kind: "circle", c: well.at, r: well.r + 0.08 },
    ...houses.map(houseBox),
    { name: "notice board", height: 1.9, kind: "circle", c: noticeBoard.at, r: 0.45 },
    ...lampPosts.map((at, i) => ({ name: `lamp ${i + 1}`, height: 1.9, kind: "circle" as const, c: at, r: 0.08 })),
    ...benches.map((b, i) => ({ name: `bench ${i + 1}`, height: 0.9, kind: "circle" as const, c: b.at, r: 0.6 })),
    ...squareTrees.map((t, i) => ({ name: `tree ${i + 1}`, height: 5, kind: "circle" as const, c: [t.position[0], t.position[2]] as Vec2, r: 0.3 * t.scale })),
    ...crates.map((c, i) => ({ name: `crate ${i + 1}`, height: 0.55, kind: "circle" as const, c: c.at, r: c.s * 0.75, group: "crates" })),
    ...planters.map((at, i) => ({ name: `planter ${i + 1}`, height: 0.7, kind: "circle" as const, c: at, r: 0.28 })),
  ],
  marks: {
    // Standing spots keep clear of the step/sill for the widest cast member.
    // East end of the sill: someone here looking at the tin turns three-quarters to the square.
    sill: { at: [bakery.position[0] + bakery.displayX + 0.75, bakeryFront + 0.95], heading: Math.PI },
    pie: { at: [bakery.position[0] + bakery.displayX + 0.15, bakeryFront + 0.28] }, // the empty tin itself
    bakeryDoor: { at: [bakery.position[0] + bakery.doorX, bakeryFront + 1.25], heading: 0 },
    bakeryFront: { at: [3.0, -2.4], heading: Math.PI },
    // Beside someone at the sill, for a quiet word. East side, so the camera
    // can still see the sill (and the tin) from the west.
    bySill: { at: [3.95, -2.7], heading: -2.4 },
    wellFront: { at: [-1.4, 0.55], heading: 0 },
    wellSide: { at: [-0.05, -0.75], heading: -Math.PI / 2 },
    center: { at: [1.2, 0.4], heading: 0 },
    southLane: { at: [1.7, 10.5], heading: Math.PI },
    southEdge: { at: [1.0, 5.2], heading: Math.PI },
    westLane: { at: [-10.5, 2.6], heading: Math.PI / 2 },
    board: { at: [-3.9, -1.5], heading: -2.5 },
  },
  cameras: {
    establishing: { pos: [2.2, 4.2, 12.5], look: [0.6, 1.2, -2.8], fov: 46 },
    bakery: { pos: [1.0, 1.5, 1.6], look: [2.9, 1.0, -4.2], fov: 36 },
    // Low on the south edge, looking up into the square: arrivals look small.
    lowSouth: { pos: [1.4, 0.5, 8.6], look: [2.0, 1.9, -3.0], fov: 40 },
    // Whoever's working at the well from its east side, three-quarter front,
    // with the well beside them: wide enough to hold both in 9:16.
    well: { pos: [-1.6, 1.5, 3.2], look: [-0.45, 1.0, -0.75], fov: 54 },
  },
  flock: {
    count: 7,
    home: { c: [1.9, 2.5], r: 1.7 }, // the sunny south side of the plaza
    perches: [
      [2.6, 4.02, -6.0], // bakery ridge
      [-1.4, 2.32, -0.6], // well roof
      [-4.4, 4.02, -7.4], // blue house ridge
    ],
  },
  // The square's regulars. Kept to the edges, so the story has the middle.
  life: [
    { id: "gossipA", look: villager(1), routine: { kind: "chat", at: [-1.05, -5.0], partner: [-0.1, -5.35], leads: true } },
    { id: "gossipB", look: villager(2), routine: { kind: "chat", at: [-0.1, -5.35], partner: [-1.05, -5.0], leads: false } },
    { id: "benchElder", look: villager(3, "elder"), routine: { kind: "sit", at: [4.61, 3.74], heading: -0.5, seat: 0.45 } },
    { id: "doorstep", look: villager(9), routine: { kind: "idle", at: [-5.6, -4.9], heading: 0.5 } },
    {
      id: "errands",
      look: villager(4),
      routine: {
        kind: "errands",
        speed: 0.95,
        stops: [
          { at: [-9.8, 2.5], dwell: 1.5 },
          { at: [-3.7, -1.45], dwell: 4.5, face: [-4.5, -2.4] }, // reads the festival poster
          { at: [-0.7, -3.3], dwell: 5, face: [2.6, -3.0] }, // stops to watch the commotion at the bakery
          { at: [-3.0, 2.6], dwell: 2.5, face: [1, 1.5] }, // watches the square
        ],
      },
    },
    { id: "stroller", look: villager(5, "elder"), routine: { kind: "loop", speed: 0.55, path: [[-5.0, 3.6], [-3.6, 5.6], [-6.0, 7.0], [-6.8, 4.6]] } },
    { id: "kid", look: villager(6, "kid"), routine: { kind: "loop", speed: 1.7, stride: 4.4, path: [[5.9, 2.7], [7.4, 2.9], [8.1, 4.3], [7.4, 5.5], [5.7, 5.2], [5.2, 3.9]] } },
  ],
} satisfies Location;
