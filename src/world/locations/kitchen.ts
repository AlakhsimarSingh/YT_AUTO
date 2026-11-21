// Gran's kitchen: the inside of the cottage, as she left it. Dust sheets,
// the kettle, and her notes everywhere. Pure data; KitchenSet.tsx draws it.
// The room is open toward +z, where the camera stands.

import type { Obstacle, Vec3 } from "../layout";
import type { Location } from "./types";

export const ROOM = { x0: -3, x1: 3, z0: -2.5, z1: 2.5, height: 2.6 };
export const COUNTER = { x0: -2.9, x1: 0.4, depth: 0.6, height: 0.9 };
export const WINDOW = { x: 1.3, y0: 1.0, y1: 2.0, width: 1.1 };
// Over on the right, out of the room shot (which looks in from the stairs side).
export const TABLE = { at: [1.9, 0.5] as [number, number] };
export const STAIRS = { x0: -3, x1: -2.2, zBottom: 2.2, steps: 9, rise: 0.2, run: 0.27 };
export const KETTLE: Vec3 = [-0.3, COUNTER.height, ROOM.z0 + 0.3];

// Gran's notes: where they're stuck, which way they face, what they say.
export const NOTES = {
  mugs: { pos: [-1.2, 1.78, ROOM.z0 + 0.36] as Vec3, facing: 0, text: "Mugs. Not the blue one." },
  // On the newel post at the foot of the stairs, where you'd see it on the way up.
  stairs: { pos: [STAIRS.x1 - 0.02, 0.95, STAIRS.zBottom + 0.07] as Vec3, facing: 0, text: "Third step creaks. Skip it." },
  key: { pos: [ROOM.x1 - 0.04, 1.3, 0.45] as Vec3, facing: -Math.PI / 2, text: "Spare key's under the frog." },
  clock: { pos: [ROOM.x1 - 0.04, 1.42, -0.9] as Vec3, facing: -Math.PI / 2, text: "The clock's stopped. Leave it." },
  kettle: { pos: [KETTLE[0], KETTLE[1] + 0.11, KETTLE[2] + 0.115] as Vec3, facing: 0, text: "Don't sell it to them." },
};
export const CLOCK: Vec3 = [ROOM.x1 - 0.05, 1.85, -0.9];
// Mira's own note, stuck up among Gran's on the cupboard (a writing surface).
export const MY_NOTE: Vec3 = [-0.8, 1.74, ROOM.z0 + 0.36];
// A jar of roses by the kettle, cut from Tobin's bushes next door (apricot,
// the colour only he grows). Nobody mentions it.
export const ROSE_JAR: Vec3 = [0.18, COUNTER.height, KETTLE[2] - 0.02];

// Walls, counter and stairs are one built room: they touch on purpose.
const wall = (name: string, c: [number, number], half: [number, number]): Obstacle => ({ name, group: "room", kind: "box", c, half, height: 3 });
const counterDepthEnd = ROOM.z0 + COUNTER.depth;

export const kitchen = {
  id: "kitchen",
  name: "Gran's kitchen",
  floor: "wood", // old boards
  ground: () => 0,
  obstacles: [
    wall("back wall", [0, ROOM.z0 - 0.05], [3.1, 0.05]),
    wall("left wall", [ROOM.x0 - 0.05, 0], [0.05, 2.6]),
    wall("right wall", [ROOM.x1 + 0.05, 0], [0.05, 2.6]),
    { name: "counter", group: "room", kind: "box", c: [(COUNTER.x0 + COUNTER.x1) / 2, ROOM.z0 + COUNTER.depth / 2], half: [(COUNTER.x1 - COUNTER.x0) / 2, COUNTER.depth / 2], height: 0.95 },
    { name: "table", kind: "circle", c: TABLE.at, r: 0.7, height: 0.85 },
    {
      name: "stairs",
      group: "room",
      kind: "box",
      c: [(STAIRS.x0 + STAIRS.x1) / 2, STAIRS.zBottom - (STAIRS.steps * STAIRS.run) / 2],
      half: [(STAIRS.x1 - STAIRS.x0) / 2, (STAIRS.steps * STAIRS.run) / 2],
      height: STAIRS.steps * STAIRS.rise,
    },
  ] satisfies Obstacle[],
  surfaces: ["myNote"],
  marks: {
    myNote: { at: [MY_NOTE[0], MY_NOTE[2]] },
    atKettle: { at: [KETTLE[0], counterDepthEnd + 0.48], heading: Math.PI },
    // Sitting on the floor, back against the cupboards, facing into the room.
    floor: { at: [-1.4, counterDepthEnd + 0.46], heading: 0 },
    mugs: { at: [NOTES.mugs.pos[0], NOTES.mugs.pos[2]] },
    stairsNote: { at: [NOTES.stairs.pos[0], NOTES.stairs.pos[2]] },
    keyNote: { at: [NOTES.key.pos[0], NOTES.key.pos[2]] },
    clockNote: { at: [NOTES.clock.pos[0], NOTES.clock.pos[2]] },
    kettleNote: { at: [NOTES.kettle.pos[0], NOTES.kettle.pos[2]] },
  },
  cameras: {
    // From the stairs side: the window, the kettle, and the spot on the floor all in frame.
    room: { pos: [-1.2, 1.55, 2.35], look: [-0.95, 0.8, -1.5], fov: 50 },
    // Up by the ceiling at the open side of the room, looking down: makes her small.
    corner: { pos: [0.4, 2.4, 2.3], look: [-1.2, 0.45, -1.3], fov: 44 },
  },
} satisfies Location;
