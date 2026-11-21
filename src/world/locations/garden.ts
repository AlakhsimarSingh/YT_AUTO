// Gran's cottage from the front garden, with Tobin's house next door.
// Pure data; GardenSet.tsx draws it. Builds on the original cottage corner
// (world/layout.ts): same cottage, path, tree and lantern.

import type { Vec2 } from "../../lib/geom";
import { cottage, distanceToPath, fences, lantern, obstacles as cottageObstacles, trees, type Obstacle, type Vec3 } from "../layout";
import { groundHeight } from "../terrain";
import type { Location } from "./types";

export const tobinHouse = { position: [6.7, 0, -5.4] as Vec3, width: 3.6, depth: 3.0, rotationY: -0.12 };
// The fence between the two gardens.
export const gardenFence: [Vec2, Vec2] = [
  [2.95, 2.3],
  [2.95, -3.1],
];
// FOR SALE sign: a short stake (Mira hammers its top) with the board below,
// knocked a little crooked.
export const saleSign = { at: [1.55, 0.95] as Vec2, tilt: 0.13, stakeTop: 0.66 };
// The apricot rose only Tobin grows. (The same blooms turn up in a jar in
// Gran's kitchen: a clue, never pointed at.)
export const TOBIN_ROSES = ["#f2a65a", "#f7c48e", "#e4874a"];

// Tobin's roses along his side of the fence.
export const roses: Vec2[] = [
  [3.5, 1.5],
  [3.45, 0.25],
  [3.5, -1.0],
  [4.4, 1.6],
];
// One more, by Gran's front door, the same apricot as his: he planted it.
// (Ep 0: "Tobin swears they're nothing to do with him.") Never pointed at.
export const granRose: Vec2 = [-1.55, -2.95];

// Gran's note on the outside of her front door, at eye level, waiting for
// whoever finally came. A writing surface ("doorNote").
const front = cottage.position[2] + cottage.depth / 2;
export const DOOR_NOTE: Vec3 = [0.15, 0.35 + 0.95, front + 0.075];

export const garden = {
  id: "garden",
  name: "Gran's garden",
  floor: "path", // the earth path and grass
  ground: groundHeight,
  obstacles: [
    ...cottageObstacles.filter((o) => o.name !== "fence 2"),
    { name: "garden fence", kind: "segment", a: gardenFence[0], b: gardenFence[1], r: 0.08, height: 0.9 },
    { name: "sale sign", kind: "circle", c: saleSign.at, r: 0.05, height: 1.0 },
    // The board itself: you can stand at it, but don't film through its blank back.
    { name: "sale sign board", kind: "circle", c: saleSign.at, r: 0.3, height: 0.62, cameraOnly: true },
    { name: "tobin's house", kind: "box", c: [tobinHouse.position[0], tobinHouse.position[2]], half: [(tobinHouse.width + 0.2) / 2, (tobinHouse.depth + 0.2) / 2] },
    ...roses.map((c, i) => ({ name: `roses ${i + 1}`, kind: "circle" as const, c, r: 0.28, height: 0.7 })),
    { name: "gran's rose", kind: "circle", c: granRose, r: 0.28, height: 0.7 },
  ] satisfies Obstacle[],
  marks: {
    // Standing just behind the stake, mallet in reach of its top.
    atSign: { at: [1.12, 1.35], heading: 2.35 },
    road: { at: [1.9, 11.5], heading: Math.PI },
    pipStop: { at: [0.35, 2.3], heading: 2.6 },
    tobinRoses: { at: [3.85, 0.85], heading: 0.63 }, // facing his roses, his back half-turned to Mira's garden
    door: { at: [0, -2.6], heading: Math.PI },
    // At her front door, close enough to read the note on it (clear of the step).
    atDoor: { at: [-0.3, -2.25], heading: Math.PI },
    doorNote: { at: [DOOR_NOTE[0], DOOR_NOTE[2]] },
  },
  surfaces: ["doorNote"],
  cameras: {
    establishing: { pos: [1.8, 2.2, 8.8], look: [0.85, 0.9, 0.6], fov: 42 },
    overFence: { pos: [5.8, 1.5, 3.4], look: [1.4, 0.8, 0.9], fov: 34 },
  },
} satisfies Location;

// For the set: the path, the original fences (minus the one the garden fence replaces), and the lantern.
export const gardenScenery = { cottage, trees, lantern, fences: fences.slice(0, 1), pathDistance: distanceToPath };
