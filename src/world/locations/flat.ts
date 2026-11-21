// Mira's flat in the city: one small room on the ninth floor, a desk under
// a big rainy window, a narrow bed, a kitchenette; and the city around it,
// for the aerial. Pure data; FlatSet.tsx draws it.

import type { Obstacle, Vec3 } from "../layout";
import type { Location } from "./types";

export const ROOM = { x0: -1.8, x1: 1.8, z0: -1.6, z1: 2.2, height: 2.5 };
export const WINDOW = { x: 0.3, y0: 0.9, y1: 2.25, width: 1.7 };
export const DESK = { x0: -0.45, x1: 1.05, z0: ROOM.z0, z1: ROOM.z0 + 0.6, height: 0.74 };
export const BED = { x0: ROOM.x0, x1: ROOM.x0 + 0.95, z0: 0.2, z1: ROOM.z1, height: 0.48 };
export const KITCHENETTE = { x0: ROOM.x1 - 0.6, x1: ROOM.x1, z0: -0.2, z1: 1.6, height: 0.9 };

const top = DESK.height;
// Things on the desk (centres). Each is a named prop the script can hide.
export const DESK_PROPS = {
  laptop: [0.3, top, -1.3] as Vec3,
  lamp: [-0.28, top, -1.42] as Vec3,
  phone: [-0.08, top, -1.12] as Vec3,
  envelopes: [0.9, top, -1.2] as Vec3,
  pad: [0.55, top, -1.07] as Vec3,
};
// An opened letter, put down in front of her (drawn only while it has writing).
export const LETTER = { at: [-0.02, top, -1.1] as Vec3, w: 0.16 };
// Where she sits: a stool, close enough to type.
export const SEAT = { at: [0.3, -0.52] as [number, number], height: 0.45 };

// The city. Her floor is the ninth: the street is 24 m below. Her building's
// front is the window wall; the street runs along x in front of it, with a
// block of towers across the road and more along the cross streets.
export const CITY = {
  street: -24,
  floor: 3, // storey height
  building: { x0: -6, x1: 6, z0: ROOM.z0 - 0.12, z1: 14, top: 9 },
  road: { z0: ROOM.z0 - 2, z1: ROOM.z0 - 16 }, // the avenue under her window
};

const wall = (name: string, c: [number, number], half: [number, number]): Obstacle => ({ name, group: "room", kind: "box", c, half, height: 3 });

export const flat = {
  id: "flat",
  name: "Mira's flat",
  floor: "carpet",
  ground: () => 0,
  obstacles: [
    // The back wall around the window, so a camera outside can look in.
    wall("back wall left", [(ROOM.x0 - 0.1 + WINDOW.x - WINDOW.width / 2) / 2, ROOM.z0 - 0.05], [(WINDOW.x - WINDOW.width / 2 - ROOM.x0 + 0.1) / 2, 0.05]),
    wall("back wall right", [(WINDOW.x + WINDOW.width / 2 + ROOM.x1 + 0.1) / 2, ROOM.z0 - 0.05], [(ROOM.x1 + 0.1 - WINDOW.x - WINDOW.width / 2) / 2, 0.05]),
    { name: "under the window", group: "room", kind: "box", c: [WINDOW.x, ROOM.z0 - 0.05], half: [WINDOW.width / 2, 0.05], height: WINDOW.y0 },
    wall("left wall", [ROOM.x0 - 0.05, 0.3], [0.05, 2.0]),
    wall("right wall", [ROOM.x1 + 0.05, 0.3], [0.05, 2.0]),
    { name: "desk", group: "room", kind: "box", c: [(DESK.x0 + DESK.x1) / 2, (DESK.z0 + DESK.z1) / 2], half: [(DESK.x1 - DESK.x0) / 2, (DESK.z1 - DESK.z0) / 2], height: 0.8 },
    { name: "bed", group: "room", kind: "box", c: [(BED.x0 + BED.x1) / 2, (BED.z0 + BED.z1) / 2], half: [(BED.x1 - BED.x0) / 2, (BED.z1 - BED.z0) / 2], height: 0.6 },
    {
      name: "kitchenette",
      group: "room",
      kind: "box",
      c: [(KITCHENETTE.x0 + KITCHENETTE.x1) / 2, (KITCHENETTE.z0 + KITCHENETTE.z1) / 2],
      half: [(KITCHENETTE.x1 - KITCHENETTE.x0) / 2, (KITCHENETTE.z1 - KITCHENETTE.z0) / 2],
      height: 0.95,
    },
  ] satisfies Obstacle[],
  surfaces: ["phone", "pad", "letter"],
  marks: {
    seat: { at: SEAT.at, heading: Math.PI }, // facing the desk and the window
    pad: { at: [DESK_PROPS.pad[0], DESK_PROPS.pad[2]] },
    letter: { at: [LETTER.at[0], LETTER.at[2]] },
    laptop: { at: [DESK_PROPS.laptop[0], DESK_PROPS.laptop[2]] },
    phone: { at: [DESK_PROPS.phone[0], DESK_PROPS.phone[2]] },
    envelopes: { at: [DESK_PROPS.envelopes[0], DESK_PROPS.envelopes[2]] },
    window: { at: [WINDOW.x, ROOM.z0] },
    room: { at: [0, 1.2] }, // the middle of the room, behind her
  },
  cameras: {
    // High over the avenue in the rain, looking down at her lit window.
    aerial: { pos: [17, 31, -42], look: [WINDOW.x, 1.4, ROOM.z0], fov: 40 },
    // Up in the corner by the ceiling: the whole tiny room, her small at the desk.
    corner: { pos: [-1.35, 2.3, 2.0], look: [0.35, 0.55, -1.0], fov: 52 },
    // From outside, through the wet glass.
    outside: { pos: [0.55, 1.12, -2.6], look: [0.3, 1.0, -0.45], fov: 34 },
  },
} satisfies Location;
