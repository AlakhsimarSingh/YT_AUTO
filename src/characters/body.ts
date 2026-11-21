// Character self-collision. Pure math, no React, so tests can sweep every
// cast member through every gesture and walk phase.
//
// The body is described as a solid of revolution: for each height y, the
// radius of the outermost solid layer (skirt, coat, belly, ...). Arms and the
// items they carry are approximated by spheres. resolveArm() pushes an arm
// radially outward, by the smallest amount, until every sphere clears the
// body. So a big belly or a long coat automatically makes the arms hang wider,
// and a basket can never sink into a skirt.

import * as THREE from "three";
import { clamp } from "../lib/math";
import { blendArm, gestureArms, type ArmRot } from "./gestures";
import type { CarryItem, CharacterLook, CharacterPose } from "./types";

export type Sphere = { p: THREE.Vector3; r: number };

export const CLEARANCE = 0.006;
// Shared with parts/Outfit.tsx so the drawn shapes and the colliders agree.
export const BELLY_Y = 0.47; // belly centre, fraction of height
export const SATCHEL: [number, number, number] = [-0.22, 0.42, -0.13]; // bag on the back of the right hip
// The upper arm may brush the body near the shoulder (it is attached there),
// so only its core line must stay outside; hands and held items must fully clear.
const ELBOW = { y: -0.125, r: 0.012 };
const HAND = { y: -0.25, r: 0.05 };

// Spheres for a carried item, as offsets from the hand. The item hangs
// upright (in the character's root frame), so offsets are "world-down".
export const CARRY_SPHERES: Record<CarryItem, { o: [number, number, number]; r: number }[]> = {
  basket: [
    { o: [0, -0.1, 0.03], r: 0.07 },
    { o: [0, -0.1, -0.03], r: 0.07 },
  ],
  lantern: [{ o: [0, -0.1, 0], r: 0.05 }],
  clipboard: [
    { o: [0, -0.05, 0.03], r: 0.06 },
    { o: [0, -0.13, 0.03], r: 0.06 },
  ],
  // Held like a tool, moving with the arm: kept clear by the arm itself.
  mallet: [],
  wateringCan: [{ o: [0, -0.1, 0.06], r: 0.08 }],
  // Held up in the hand (see PHONE_HOLD).
  phone: [{ o: [0, 0.045, 0], r: 0.045 }],
  // A small case hanging at her side, long way front to back.
  suitcase: [
    { o: [0, -0.13, 0.09], r: 0.055 },
    { o: [0, -0.13, 0], r: 0.055 },
    { o: [0, -0.13, -0.09], r: 0.055 },
  ],
  // A cane is long: sample along the shaft down to the ground.
  cane: Array.from({ length: 9 }, (_, i) => ({ o: [0, -0.05 - i * 0.05, 0.02] as [number, number, number], r: 0.02 })),
};

// A layer of clothing/body as a solid of revolution: radius r0 at y0 to r1 at y1.
// These must match what parts/Outfit.tsx and Character.tsx draw.
type Layer = { y0: number; y1: number; r0: number; r1: number };

export const bodyLayers = (look: CharacterLook): Layer[] => {
  const { height: h, width: w } = look.build;
  const L: Layer[] = [];
  if (look.bottom.type === "skirt") {
    L.push({ y0: 0.29 * h, y1: 0.49 * h, r0: 0.27 * w, r1: 0.2 * w });
    if (look.apron) L.push({ y0: 0.25 * h, y1: 0.49 * h, r0: 0.3 * w + 0.014, r1: 0.2 * w + 0.014 });
  } else {
    L.push({ y0: 0.29 * h, y1: 0.43 * h, r0: 0.2 * w, r1: 0.2 * w });
  }
  L.push({ y0: 0.45 * h, y1: 0.71 * h, r0: 0.2 * w, r1: 0.14 * w });
  if (look.topStyle === "knit" && !look.coat) L.push({ y0: 0.405 * h, y1: 0.5 * h, r0: 0.248 * w, r1: 0.208 * w });
  if (look.coat) {
    L.push({ y0: (look.coat.long ? 0.16 : 0.23) * h, y1: 0.71 * h, r0: 0.28 * w, r1: 0.16 * w });
    if (look.coat.belt) L.push({ y0: 0.43 * h, y1: 0.47 * h, r0: 0.25 * w, r1: 0.24 * w });
  }
  return L;
};

const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};

// Signed distance from (R, y) in the radial half-plane to one layer's
// trapezoid (negative inside). The axis side never counts as an exit.
const layerSdf = ({ y0, y1, r0, r1 }: Layer, R: number, y: number) => {
  const edges = [
    segDist(R, y, 0, y0, r0, y0),
    segDist(R, y, r0, y0, r1, y1),
    segDist(R, y, r1, y1, 0, y1),
  ];
  const d = Math.min(...edges);
  const inside = y >= y0 && y <= y1 && R <= r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  return inside ? -d : d;
};

// Signed distance to the whole body (min of the parts, so it stays
// continuous everywhere, including around hems and edges).
export const bodySdf = (look: CharacterLook, R: number, y: number): number => {
  const { height: h, width: w, belly = 0 } = look.build;
  let d = Infinity;
  for (const l of bodyLayers(look)) d = Math.min(d, layerSdf(l, R, y));
  if (belly > 0) {
    const BR = (0.2 + belly * 0.06) * w;
    const off = 0.05 * belly;
    d = Math.min(d, (Math.hypot(Math.max(0, R - off), (y - BELLY_Y * h) / 0.85) - BR) * 0.85);
  }
  return d;
};

// Outermost solid radius at height y (body space, before hunch/lean).
export const bodyRadius = (look: CharacterLook, y: number): number => {
  const { height: h, width: w, belly = 0 } = look.build;
  let r = 0;
  for (const l of bodyLayers(look)) {
    if (y >= l.y0 && y <= l.y1) r = Math.max(r, l.r0 + ((l.r1 - l.r0) * (y - l.y0)) / (l.y1 - l.y0));
  }
  if (belly > 0) {
    const BR = (0.2 + belly * 0.06) * w;
    const dy = (y - BELLY_Y * h) / (0.85 * BR);
    if (Math.abs(dy) < 1) r = Math.max(r, 0.05 * belly + BR * Math.sqrt(1 - dy * dy));
  }
  return r;
};

// Non-radial solids: things hanging off one side of the body.
export const bodyBlobs = (look: CharacterLook): Sphere[] => {
  const { height: h, width: w } = look.build;
  const blobs: Sphere[] = [];
  for (const a of look.accessories ?? []) {
    if (a.type === "satchel") blobs.push({ p: new THREE.Vector3(SATCHEL[0] * w, SATCHEL[1] * h, SATCHEL[2]), r: 0.1 });
  }
  return blobs;
};

// How far a sphere is outside the body (negative = penetrating).
export const sphereClearance = (look: CharacterLook, s: Sphere, blobs = bodyBlobs(look)): number => {
  let worst = bodySdf(look, Math.hypot(s.p.x, s.p.z), s.p.y) - s.r;
  for (const b of blobs) worst = Math.min(worst, s.p.distanceTo(b.p) - s.r - b.r);
  return worst;
};

// Shoulders sit on the body's surface: a round character's arms attach
// further out instead of growing out of the middle of the belly.
export const shoulderOf = (look: CharacterLook, side: 1 | -1, shoulderY: number) =>
  new THREE.Vector3(side * Math.max(0.19 * look.build.width, bodyRadius(look, shoulderY) - 0.03), shoulderY, 0);

// Spheres of one arm (elbow, hand, carried item) in upper-body space.
export const armSpheres = (
  look: CharacterLook,
  side: 1 | -1,
  a: ArmRot,
  shoulderY: number,
  tilt: number,
  held: CharacterLook["carry"] = look.carry,
): Sphere[] => {
  const shoulder = shoulderOf(look, side, shoulderY);
  const rot = new THREE.Euler(a.x, a.y, a.out * side);
  const at = (y: number) => new THREE.Vector3(0, y, 0).applyEuler(rot).add(shoulder);
  const hand = at(HAND.y);
  const spheres: Sphere[] = [
    { p: at(ELBOW.y), r: ELBOW.r },
    { p: hand, r: HAND.r },
  ];
  const carry = held && (held.hand === "R" ? -1 : 1) === side ? held.item : null;
  if (carry) {
    const untilt = new THREE.Euler(-tilt, 0, 0);
    for (const { o, r } of CARRY_SPHERES[carry]) {
      spheres.push({ p: new THREE.Vector3(o[0] * side, o[1], o[2]).applyEuler(untilt).add(hand), r });
    }
  }
  return spheres;
};

export const armClearance = (look: CharacterLook, side: 1 | -1, a: ArmRot, shoulderY: number, tilt: number, held: CharacterLook["carry"] = look.carry) => {
  const blobs = bodyBlobs(look);
  return Math.min(...armSpheres(look, side, a, shoulderY, tilt, held).map((s) => sphereClearance(look, s, blobs)));
};

// Smallest radial push that makes the arm clear the body. The push direction
// follows where the hand is around the body (sideways for a hand at the
// hip, forward for a hand on the chest), so it varies smoothly frame to frame.
export const resolveArm = (
  look: CharacterLook,
  side: 1 | -1,
  a: ArmRot,
  shoulderY: number,
  tilt: number,
  held: CharacterLook["carry"] = look.carry,
): ArmRot => {
  if (armClearance(look, side, a, shoulderY, tilt, held) >= CLEARANCE) return a;
  const hand = armSpheres(look, side, a, shoulderY, tilt)[1].p;
  const phi = Math.atan2(hand.z, Math.abs(hand.x));
  const pushed = (s: number): ArmRot => ({ x: a.x - s * Math.sin(phi), y: a.y, out: a.out + s * Math.cos(phi) });
  const shoulder = shoulderOf(look, side, shoulderY);
  const blobs = bodyBlobs(look);

  // Fixed-point push: each step rotates the arm by the deepest penetration
  // divided by that sphere's lever arm from the shoulder. A fixed number of
  // continuous steps keeps the result continuous frame to frame. (Searching
  // for the "first clear" push is not: the clear region can have gaps, e.g.
  // a basket slipping between a sweater hem and a flared skirt, and the
  // answer jumps when a gap closes.)
  let s = 0;
  for (let i = 0; i < 12; i++) {
    let step = 0;
    for (const sp of armSpheres(look, side, pushed(s), shoulderY, tilt, held)) {
      const pen = CLEARANCE + 0.002 - sphereClearance(look, sp, blobs);
      if (pen > 0) step = Math.max(step, pen / Math.max(0.08, sp.p.distanceTo(shoulder)));
    }
    s += step;
  }
  return pushed(s);
};

// The left arm raised out to the side, hand beside the jaw under the ear
// (a chibi arm is too short to reach the ear itself; the phone spans the gap).
export const PHONE_CALL: ArmRot = { x: 0.42, y: 0, out: 2.71 }; // hand at about (0.29, 0.85, 0.09): under the phone, clear of the head

// What the character is holding now: the pose can override the look's default.
export const heldBy = (look: CharacterLook, pose: CharacterPose) => (pose.carry !== undefined ? (pose.carry ?? undefined) : look.carry);

// The final arm rotations for a pose: walk swing, blended into the gesture,
// then pushed clear of the body. Character.tsx renders exactly this.
export const poseArms = (look: CharacterLook, pose: CharacterPose) => {
  const { height: h, hunch = 0 } = look.build;
  const walk = pose.walk;
  const armSwing = -Math.sin(pose.walkPhase) * 0.55 * walk;
  const tilt = hunch + pose.lean + 0.05 * walk;
  const gesture = gestureArms(pose.gesture.name, pose.gesture.time);
  const gw = clamp(pose.gesture.weight);
  const shoulderY = 0.64 * h + gesture.shoulderLift * gw;
  const arm = (side: 1 | -1): ArmRot => {
    const base: ArmRot = { x: side * armSwing, y: 0, out: 0.22 + (1 - walk) * 0.05 };
    let a = blendArm(base, side === -1 ? gesture.R : gesture.L, gw);
    // On a call, the left hand comes up beside the jaw and holds the phone to the ear.
    if (side === 1 && pose.phoneHold) a = blendArm(a, PHONE_CALL, clamp(pose.phoneHold));
    return resolveArm(look, side, a, shoulderY, tilt, heldBy(look, pose));
  };
  return { L: arm(1), R: arm(-1), shoulderY, tilt };
};

// A phone held to read: just above the fist, lying almost flat, screen up
// toward the eyes, turned a touch outward (`yaw` is for the right hand;
// mirrored for the left). Carry.tsx draws it with exactly this.
// Held by its bottom edge, so the fist doesn't cover the words.
export const PHONE_HOLD = { offset: [0, 0.045, 0.075] as [number, number, number], tilt: 1.3, yaw: 0.25 };

// Where a held item is in the world, which way its face points (a phone's
// screen) and which way is its top, for inserts that film what someone is
// holding. Carried items are drawn upright in the character's root frame at
// the hand.
export const heldView = (look: CharacterLook, pose: CharacterPose) => {
  const held = heldBy(look, pose);
  if (!held) return null;
  const { L, R, shoulderY, tilt } = poseArms(look, pose);
  const side = held.hand === "R" ? -1 : 1;
  const a = side === -1 ? R : L;
  const pivot = new THREE.Vector3(0, 0.3 * look.build.height, 0);
  const hand = new THREE.Vector3(0, HAND.y, 0).applyEuler(new THREE.Euler(a.x, a.y, a.out * side)).add(shoulderOf(look, side, shoulderY));
  const local = hand.sub(pivot).applyEuler(new THREE.Euler(tilt, 0, 0)).add(pivot);
  const face = new THREE.Vector3(0, 0, -1);
  const up = new THREE.Vector3(0, 1, 0);
  if (held.item === "phone") {
    local.add(new THREE.Vector3(...PHONE_HOLD.offset));
    const hold = new THREE.Euler(PHONE_HOLD.tilt, -PHONE_HOLD.yaw * side, 0, "YXZ");
    face.applyEuler(hold);
    up.applyEuler(hold);
  }
  const root = new THREE.Euler(0, pose.heading, 0);
  const p = local.applyEuler(root).add(new THREE.Vector3(...pose.position));
  const v3 = (v: THREE.Vector3) => v.applyEuler(root).toArray() as [number, number, number];
  return { item: held.item, side, p: p.toArray() as [number, number, number], face: v3(face), up: v3(up) };
};

// Footprint radius on the ground, for scene-level overlap checks.
export const footprint = (look: CharacterLook) => {
  let r = 0;
  for (let y = 0; y < 0.8 * look.build.height; y += 0.02) r = Math.max(r, bodyRadius(look, y));
  return r + (look.carry ? 0.12 : 0.06);
};
