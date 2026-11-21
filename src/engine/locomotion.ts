import { clamp } from "../lib/math";

// Movement is defined by a speed profile, never by easing position directly.
// Speed ramps up and down with a smoothstep, so it is continuous by
// construction, and distance is its exact integral.
//
//   speed
//     |     ______________
//     |    /              \
//     |___/                \___
//         start  accel  decel  end

export type MoveSpec = {
  startFrame: number;
  endFrame: number;
  distance: number;
  accelFrames?: number;
  decelFrames?: number;
};

export type MoveState = {
  distance: number; // travelled so far
  speed: number; // units per frame
  speed01: number; // 0..1 relative to cruise speed (drives stride amplitude)
  moving: boolean;
};

// Integral of smoothstep(0..1) from 0 to u.
const smoothIntegral = (u: number) => u * u * u - (u * u * u * u) / 2;
const smooth = (u: number) => u * u * (3 - 2 * u);

export const cruiseSpeed = ({ startFrame, endFrame, distance, accelFrames, decelFrames }: MoveSpec) => {
  const total = endFrame - startFrame;
  const a = Math.min(accelFrames ?? 18, total / 2);
  const d = Math.min(decelFrames ?? 24, total / 2);
  return distance / (total - a / 2 - d / 2);
};

export const moveAt = (spec: MoveSpec, frame: number): MoveState => {
  const { startFrame, endFrame, distance } = spec;
  const total = endFrame - startFrame;
  if (total <= 0) throw new Error(`Move must last at least one frame (got ${startFrame}→${endFrame})`);
  const a = Math.min(spec.accelFrames ?? 18, total / 2);
  const d = Math.min(spec.decelFrames ?? 24, total / 2);
  const v = cruiseSpeed(spec);
  const t = clamp(frame - startFrame, 0, total);

  let dist: number;
  let speed: number;
  if (t < a) {
    const u = t / a;
    dist = v * a * smoothIntegral(u);
    speed = v * smooth(u);
  } else if (t <= total - d) {
    dist = v * (a / 2 + (t - a));
    speed = v;
  } else {
    const w = (total - t) / d;
    dist = distance - v * d * smoothIntegral(w);
    speed = v * smooth(w);
  }

  return {
    distance: dist,
    speed,
    speed01: v > 0 ? speed / v : 0,
    moving: frame > startFrame && frame < endFrame,
  };
};

// Stride cycles per unit of ground covered. Feet are phased by distance, so
// they can never slide relative to the ground, whatever the speed.
export const STRIDE_PER_UNIT = 5.2;
