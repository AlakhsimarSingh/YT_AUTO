// Tobin's workshop: a narrow room behind his house, every wall covered in
// clocks, all of them going, none of them agreeing. A long workbench under
// a lamp, drawers of parts, a grandfather clock in the corner, a window onto
// his roses. This is where Gran's stopped clock comes to be mended (Ep 7),
// and where the letter inside it is found.
// Pure data; WorkshopSet.tsx draws it. The room is open toward +z, where the camera stands.

import type { Obstacle, Vec3 } from "../layout";
import type { Location } from "./types";

export const SHOP = { x0: -2.8, x1: 2.8, z0: -2.4, z1: 2.4, height: 2.5 };
export const BENCH = { x0: -2.7, x1: 0.7, depth: 0.72, height: 0.92 };
export const WINDOW = { z: -0.4, y0: 1.0, y1: 1.95, width: 1.1 }; // in the right (+x) wall
export const LONGCASE: Vec3 = [2.25, 0, -2.0]; // the grandfather clock, in the corner
export const SHELVES = { x: -2.65, z0: -0.9, z1: 1.6 }; // along the left wall
export const STOOL: [number, number] = [-1.05, -1.05];
// Where a letter can lie on the bench, under the lamp (a writing surface).
export const BENCH_LETTER: Vec3 = [-0.55, BENCH.height + 0.004, SHOP.z0 + 0.42];
// The clock on the bench, open: whatever he's mending.
export const BENCH_CLOCK: Vec3 = [-1.25, BENCH.height, SHOP.z0 + 0.38];

// The clocks on the back wall: where, what shape, how big, what time each
// says now (they all go, at their own rate; seconds from midnight at frame 0).
export type WallClock = { at: [number, number]; kind: "round" | "square" | "arch" | "cuckoo"; size: number; startsAt: number; rate: number; case: string; pendulum?: boolean };
export const WALL_CLOCKS: WallClock[] = [
  { at: [-2.2, 1.95], kind: "round", size: 0.2, startsAt: 3 * 3600 + 12 * 60, rate: 1, case: "#6b4a30" },
  { at: [-1.65, 1.72], kind: "square", size: 0.17, startsAt: 7 * 3600 + 51 * 60, rate: 1, case: "#3e2c22" },
  { at: [-1.05, 2.05], kind: "arch", size: 0.22, startsAt: 11 * 3600 + 5 * 60, rate: 1.01, case: "#8a6440", pendulum: true },
  { at: [-0.45, 1.68], kind: "round", size: 0.14, startsAt: 5 * 3600 + 27 * 60, rate: 0.99, case: "#c9a64a" },
  { at: [0.1, 1.98], kind: "cuckoo", size: 0.24, startsAt: 2 * 3600 + 33 * 60, rate: 1, case: "#5a3a26" },
  { at: [0.7, 1.7], kind: "round", size: 0.18, startsAt: 8 * 3600 + 19 * 60, rate: 1, case: "#2e3a44" },
  { at: [1.25, 2.02], kind: "square", size: 0.15, startsAt: 12 * 3600 + 48 * 60, rate: 1.02, case: "#7a5a3c" },
  { at: [1.55, 1.6], kind: "round", size: 0.12, startsAt: 6 * 3600 + 2 * 60, rate: 1, case: "#b07a4a" },
  { at: [-2.35, 1.42], kind: "round", size: 0.11, startsAt: 10 * 3600 + 58 * 60, rate: 1, case: "#4a6048" },
  { at: [-0.75, 1.38], kind: "square", size: 0.12, startsAt: 4 * 3600 + 44 * 60, rate: 0.98, case: "#6e5240" },
  { at: [0.95, 1.35], kind: "arch", size: 0.15, startsAt: 1 * 3600 + 21 * 60, rate: 1, case: "#5e4330", pendulum: true },
];

const wall = (name: string, c: [number, number], half: [number, number]): Obstacle => ({ name, group: "shop", kind: "box", c, half, height: 3 });

export const workshop = {
  id: "workshop",
  name: "Tobin's workshop",
  floor: "wood",
  ambience: "clocks",
  ground: () => 0,
  obstacles: [
    wall("back wall", [0, SHOP.z0 - 0.05], [2.9, 0.05]),
    wall("left wall", [SHOP.x0 - 0.05, 0], [0.05, 2.5]),
    wall("right wall", [SHOP.x1 + 0.05, 0], [0.05, 2.5]),
    { name: "bench", group: "shop", kind: "box", c: [(BENCH.x0 + BENCH.x1) / 2, SHOP.z0 + BENCH.depth / 2], half: [(BENCH.x1 - BENCH.x0) / 2, BENCH.depth / 2], height: 1.0 },
    { name: "grandfather clock", group: "shop", kind: "box", c: [LONGCASE[0], LONGCASE[2]], half: [0.3, 0.25], height: 2.2 },
    { name: "shelves", group: "shop", kind: "box", c: [SHELVES.x + 0.02, (SHELVES.z0 + SHELVES.z1) / 2], half: [0.2, (SHELVES.z1 - SHELVES.z0) / 2], height: 2.2 },
    { name: "stool", kind: "circle", c: STOOL, r: 0.2, height: 0.65 },
  ] satisfies Obstacle[],
  surfaces: ["letter"],
  marks: {
    // At the bench, beside the stool, working under the lamp.
    atBench: { at: [-0.45, SHOP.z0 + BENCH.depth + 0.4], heading: Math.PI },
    // Across the bench from him, for whoever's come in.
    benchEnd: { at: [0.5, -1.4], heading: -Math.PI / 2 - 0.35 },
    // In front of the grandfather clock.
    byClock: { at: [1.6, -1.25], heading: Math.PI * 0.8 },
    // At the window, looking out at the roses.
    atWindow: { at: [SHOP.x1 - 0.55, WINDOW.z], heading: Math.PI / 2 },
    middle: { at: [0.3, 0.6], heading: 0 },
    door: { at: [2.2, 1.9], heading: -Math.PI / 2 },
    letter: { at: [BENCH_LETTER[0], BENCH_LETTER[2]] },
    benchClock: { at: [BENCH_CLOCK[0], BENCH_CLOCK[2]] },
  },
  cameras: {
    // The whole room: the wall of clocks over the bench.
    room: { pos: [0.9, 1.6, 2.45], look: [-0.5, 1.3, -2.1], fov: 50 },
    // Down onto the bench, over the shoulder of whoever's working there.
    // Along the bench from its far end: whoever works there in profile, the bench top in front of them.
    bench: { pos: [-2.2, 1.45, -1.25], look: [0.2, 1.0, -1.95], fov: 42 },
    // Low, up at the clocks: makes the room feel full of time.
    // From high in the corner, over everyone's heads, across the wall of clocks.
    clocks: { pos: [1.9, 2.25, 0.2], look: [-0.6, 1.7, -2.4], fov: 44 },
  },
} satisfies Location;
