import { lerp } from "../lib/math";
import type { GestureName } from "./types";

// Arm rotation at the shoulder: x = swing (negative raises the arm forward),
// out = away from the body (sideways), y = twist. Expressed per character
// side so gestures read the same on either arm: "R" is the character's own
// right arm (screen-left when they face the camera).
export type ArmRot = { x: number; y: number; out: number };
export type Arms = { L: ArmRot; R: ArmRot; shoulderLift: number };

const rest: ArmRot = { x: 0, y: 0, out: 0.22 };

// Hammer swing period; the strike (lowest point) lands at t = k * HAMMER_PERIOD.
export const HAMMER_PERIOD = 0.62;

export const gestureArms = (name: GestureName, t: number): Arms => {
  switch (name) {
    case "wave":
      return { L: rest, R: { x: -0.25, y: 0, out: 2.55 + Math.sin(t * 11) * 0.28 }, shoulderLift: 0 };
    case "point":
      return { L: rest, R: { x: -1.45, y: 0, out: 0.12 }, shoulderLift: 0 };
    case "handsOnHips": {
      const hip: ArmRot = { x: 0.35, y: 0, out: 0.95 };
      return { L: hip, R: hip, shoulderLift: 0 };
    }
    case "shrug": {
      const s: ArmRot = { x: -0.55, y: 0, out: 0.75 };
      return { L: s, R: s, shoulderLift: 0.035 };
    }
    case "handToChest":
      return { L: rest, R: { x: -1.0, y: 0, out: -0.45 }, shoulderLift: 0 };
    case "think":
      return { L: { x: -0.7, y: 0, out: -0.35 }, R: { x: -2.35, y: 0, out: -0.4 }, shoulderLift: 0 };
    case "cheer": {
      const up = (p: number): ArmRot => ({ x: -0.2, y: 0, out: 2.7 + Math.sin(t * 9 + p) * 0.18 });
      return { L: up(0), R: up(Math.PI), shoulderLift: 0.02 };
    }
    case "hammer": {
      // Raise and strike, ~1.6 times a second. Impact when the arm is lowest.
      const swing = 0.5 - 0.5 * Math.cos((t / HAMMER_PERIOD) * Math.PI * 2);
      return { L: { x: -0.35, y: 0, out: 0.35 }, R: { x: -0.55 - (1 - swing) * 1.5, y: 0, out: 0.15 }, shoulderLift: 0.01 };
    }
    case "water":
      return { L: rest, R: { x: -0.85, y: 0, out: 0.2 }, shoulderLift: 0 };
    case "readPhone":
      // Low in front, in toward the middle, the way you read in your lap
      // (higher, it would sit under the chin, hidden by the head). A thumb's
      // worth of scrolling.
      return { L: rest, R: { x: -1.0 + Math.sin(t * 1.3) * 0.015, y: 0, out: -0.3 }, shoulderLift: 0 };
    case "write": {
      // Forearm on the table, the hand moving along a line and back.
      const along = (t * 0.9) % 1;
      return { L: { x: -0.75, y: 0, out: -0.1 }, R: { x: -0.95 - Math.sin(t * 9) * 0.03, y: 0, out: -0.25 + along * 0.18 }, shoulderLift: 0 };
    }
    case "idle":
    default:
      return { L: rest, R: rest, shoulderLift: 0 };
  }
};

// Every gesture a script can use, with what it looks like (for the
// automated director's catalogue). Must list every GestureName.
export const GESTURES: Record<Exclude<GestureName, "idle">, string> = {
  wave: "a raised hand, waving",
  point: "pointing ahead",
  handsOnHips: "hands on hips (cross, impatient)",
  shrug: "a shrug",
  handToChest: "a hand on the chest (touched, sincere)",
  think: "hand to chin, thinking",
  cheer: "both arms up",
  hammer: "swinging a mallet (needs carry mallet); thunks are added automatically",
  water: "watering can held out, pouring (needs carry wateringCan)",
  readPhone: "phone held low to read (needs carry phone); the head drops",
  write: "a hand on the table, writing",
};

export const blendArm = (a: ArmRot, b: ArmRot, w: number): ArmRot => ({
  x: lerp(a.x, b.x, w),
  y: lerp(a.y, b.y, w),
  out: lerp(a.out, b.out, w),
});
