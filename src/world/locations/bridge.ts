// The willow bridge over the mill stream, and the millpond beyond it:
// where people in Willowmere say true things. A humped wooden footbridge,
// willows trailing in the water, Rowan's ferry boat at its mooring, the old
// mill's wheel turning upstream, and across the water the Marsh house, where
// Rowan's father watches the river from the upstairs window.
// Pure data; BridgeSet.tsx draws it. The camera side (+z) is the village bank.

import { noise2, smoothstep } from "../../lib/math";
import type { Vec2 } from "../../lib/geom";
import type { Obstacle, Vec3 } from "../layout";
import type { Location } from "./types";

// The stream runs along x, between the two banks.
export const STREAM = { near: -1.0, far: -5.2, surface: -0.28, bed: -0.95 };
// The footbridge, along z at x = 0: a gentle hump, rails both sides.
export const BRIDGE = { halfWidth: 0.68, from: 0.25, to: -6.45, rise: 0.55 };
// The Marsh house on the far bank: two storeys, its upstairs window looking
// straight down the bridge.
export const HOUSE = { x0: -5.1, x1: -1.7, zFront: -7.2, zBack: -10.0, upstairs: 2.2, eaves: 4.5 };
export const HOUSE_WINDOW = { x: -3.4, y0: 3.0, y1: 3.95, width: 0.95 };
export const HOUSE_DOOR = { x: -2.45, width: 0.85, height: 1.9 };
export const MOORING: Vec2 = [3.35, -0.7];
export const BOAT: Vec3 = [3.9, STREAM.surface, -1.75];
export const WILLOWS: { at: Vec2; scale: number; seed: number; lean: number }[] = [
  { at: [-4.7, 1.3], scale: 1.15, seed: 3, lean: -0.12 },
  { at: [4.4, -7.0], scale: 1.0, seed: 11, lean: 0.1 },
  { at: [-8.2, -6.6], scale: 0.9, seed: 17, lean: 0.06 },
  { at: [8.6, 0.9], scale: 0.85, seed: 23, lean: -0.08 },
];
export const MILL = { at: [10.5, -8.4] as Vec2, wheel: [8.0, 0.35, -5.35] as Vec3 };
export const LAMP: Vec2 = [-1.15, 0.95];
export const BENCH: { at: Vec2; heading: number } = { at: [-2.75, 1.7], heading: Math.PI };

// How far along the bridge (0 at the near end, 1 at the far end), or null off it.
export const onBridge = (x: number, z: number) => {
  if (Math.abs(x) > BRIDGE.halfWidth) return null;
  const t = (BRIDGE.from - z) / (BRIDGE.from - BRIDGE.to);
  return t >= 0 && t <= 1 ? t : null;
};
export const deckHeight = (t: number) => 0.08 + BRIDGE.rise * Math.sin(Math.PI * t);

// The banks slope down into the stream; the bridge deck rides over it; inside
// the Marsh house the floor is upstairs (only Abel goes in, to his window).
export const streamBanks = (x: number, z: number) => {
  const inside = Math.min(z - STREAM.far, STREAM.near - z); // > 0 over the water
  const dip = smoothstep(-0.55, 0.9, inside);
  const far = smoothstep(14, 40, Math.hypot(x, z + 3));
  return noise2(x * 0.8, z * 0.8) * 0.07 * (1 - dip) + (STREAM.bed - 0.02) * dip + far * (noise2(x * 0.3, z * 0.3) * 2 + 1.4);
};
export const insideHouse = (x: number, z: number) => x > HOUSE.x0 + 0.15 && x < HOUSE.x1 - 0.15 && z < HOUSE.zFront - 0.15 && z > HOUSE.zBack + 0.15;
export const bridgeGround = (x: number, z: number) => {
  if (insideHouse(x, z)) return HOUSE.upstairs;
  const t = onBridge(x, z);
  const b = streamBanks(x, z);
  return t === null ? b : Math.max(b, deckHeight(t));
};

// Paths: the lane to the bridge on this side, and on to the house door on the far side.
const seg = (x: number, z: number, a: Vec2, b: Vec2) => {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k);
};
export const bridgePathDistance = (x: number, z: number) =>
  Math.min(
    seg(x, z, [-12, 2.6], [0, 0.9]),
    seg(x, z, [0, 0.9], [1.8, 12]),
    seg(x, z, [0, -6.7], [HOUSE_DOOR.x, HOUSE.zFront + 0.4]),
    seg(x, z, [0, -6.7], [12, -8.6]),
    seg(x, z, [0.6, 0.8], [MOORING[0] - 0.3, MOORING[1] + 0.3]),
  );

// The water, cut where the bridge crosses it (you can't walk into the stream).
const WATER_EDGE = 0.25; // how far back from the waterline people stop
const water: Obstacle[] = [
  { name: "stream (west)", group: "riverside", kind: "box", c: [-20.7, (STREAM.near + STREAM.far) / 2], half: [20 - 0.02, (STREAM.near - STREAM.far) / 2 + WATER_EDGE], height: 0.05 },
  { name: "stream (east)", group: "riverside", kind: "box", c: [20.7, (STREAM.near + STREAM.far) / 2], half: [20 - 0.02, (STREAM.near - STREAM.far) / 2 + WATER_EDGE], height: 0.05 },
];
const rail = (side: 1 | -1): Obstacle => ({ name: `bridge rail (${side > 0 ? "east" : "west"})`, group: "riverside", kind: "segment", a: [side * (BRIDGE.halfWidth + 0.02), BRIDGE.from - 0.35], b: [side * (BRIDGE.halfWidth + 0.02), BRIDGE.to + 0.35], r: 0.05, height: 1.0 });
// The house's walls (as walls, so Abel can stand inside at his window).
const wall = (name: string, a: Vec2, b: Vec2): Obstacle => ({ name, group: "marsh house", kind: "segment", a, b, r: 0.14, height: HOUSE.eaves });

export const bridge = {
  id: "bridge",
  name: "The willow bridge",
  floor: "path",
  ambience: "stream",
  ground: bridgeGround,
  obstacles: [
    ...water,
    rail(1),
    rail(-1),
    wall("house front", [HOUSE.x0, HOUSE.zFront], [HOUSE.x1, HOUSE.zFront]),
    wall("house back", [HOUSE.x0, HOUSE.zBack], [HOUSE.x1, HOUSE.zBack]),
    wall("house west", [HOUSE.x0, HOUSE.zFront], [HOUSE.x0, HOUSE.zBack]),
    wall("house east", [HOUSE.x1, HOUSE.zFront], [HOUSE.x1, HOUSE.zBack]),
    ...WILLOWS.map((w, i) => ({ name: `willow ${i + 1}`, kind: "circle" as const, c: w.at, r: 0.32 * w.scale })),
    { name: "mooring post", group: "riverside", kind: "circle", c: MOORING, r: 0.1, height: 0.8 },
    { name: "lamp", kind: "circle", c: LAMP, r: 0.08 },
    { name: "bench", kind: "box", c: BENCH.at, half: [0.75, 0.25], height: 0.5 },
    { name: "mill", kind: "box", c: MILL.at, half: [2.2, 1.8] },
  ] satisfies Obstacle[],
  marks: {
    // The village bank, at the foot of the bridge.
    nearEnd: { at: [0, 0.95], heading: Math.PI },
    nearBank: { at: [-1.9, 0.5], heading: Math.PI },
    // On the hump of the bridge, face to face: one come from the village, one from the far bank.
    bridgeNear: { at: [0.05, -2.45], heading: Math.PI },
    bridgeFar: { at: [-0.05, -3.4], heading: 0 },
    // Leaning on the rail, looking upstream at the millpond.
    atRail: { at: [0.38, -3.15], heading: Math.PI / 2 },
    farEnd: { at: [0, -6.95], heading: 0 },
    houseDoor: { at: [HOUSE_DOOR.x, HOUSE.zFront + 0.55], heading: 0 },
    // Upstairs in the Marsh house, at the window, looking out at the river.
    window: { at: [HOUSE_WINDOW.x, HOUSE.zFront - 0.45], heading: 0 },
    // At Rowan's mooring, by the boat.
    mooring: { at: [MOORING[0] - 0.45, MOORING[1] + 0.45], heading: Math.PI - 0.6 },
    // In front of the bench, facing the water (to sit, or to stand by it).
    bench: { at: [BENCH.at[0], BENCH.at[1] - 0.5], heading: Math.PI },
    westLane: { at: [-11, 2.5], heading: Math.PI / 2 },
    road: { at: [1.7, 11], heading: Math.PI },
  },
  cameras: {
    // From the village lane: the bridge, the water, the Marsh house and its window.
    establishing: { pos: [3.4, 2.5, 6.8], look: [-0.9, 1.3, -4.2], fov: 42 },
    // Down at the water's edge, side on: the arch of the bridge and whoever's on it.
    side: { pos: [5.8, 1.45, -1.5], look: [0, 1.25, -3.0], fov: 36 },
    // From the hump of the bridge, up at the house window.
    window: { pos: [-0.45, 2.5, 0.05], look: [HOUSE_WINDOW.x, 3.35, HOUSE.zFront], fov: 28 },
  },
} satisfies Location;
