// Pure timeline for the vibe test: no React, no WebGL, so tests can sample
// every frame. The scene component only renders what this returns.

import { autoBlink, blendFace, emotions, restPose } from "../characters/expressions";
import type { CharacterPose } from "../characters/types";
import { moveAt, STRIDE_PER_UNIT, type MoveSpec } from "../engine/locomotion";
import { createPath } from "../engine/path";
import { easeInOutSine, lerp, smoothstep, wobble } from "../lib/math";
import { pathXAtZ, type Vec3 } from "../world/layout";
import { groundHeight } from "../world/terrain";

export const DURATION = 300;

const walkPath = createPath([
  [pathXAtZ(6.2), 6.2],
  [0.3, 5],
  [0.05, 1.5],
  [pathXAtZ(0.45), 0.45],
]);

// Already walking when the shot opens, then eases to a stop.
const walk: MoveSpec = { startFrame: 0, endFrame: 200, distance: walkPath.length, accelFrames: 0, decelFrames: 45 };

export const miraPose = (frame: number, fps: number): CharacterPose => {
  const move = moveAt(walk, frame);
  const at = walkPath.at(move.distance);

  // After stopping: look up at the glowing window, then turn back toward camera.
  const lookUp = smoothstep(205, 225, frame) * (1 - smoothstep(240, 258, frame));
  const glance = smoothstep(245, 265, frame);

  return restPose({
    position: [at.x, groundHeight(at.x, at.z), at.z],
    heading: at.heading - glance * 1.9,
    walkPhase: move.distance * STRIDE_PER_UNIT,
    walk: move.speed01,
    headYaw: wobble(frame / fps, 3) * 0.06 - glance * 0.7,
    headPitch: lookUp * 0.38 - glance * 0.05,
    blink: autoBlink(frame, fps, 1),
    face: blendFace(emotions.neutral, emotions.happy, glance),
    time: frame / fps,
  });
};

// Slow push-in from a high establishing angle down to a medium shot,
// with subtle handheld sway.
export const cameraAt = (frame: number, fps: number) => {
  const k = easeInOutSine(frame / DURATION);
  const t = frame / fps;
  const pos: Vec3 = [
    lerp(3.4, 1.75, k) + wobble(t * 0.7, 1) * 0.035,
    lerp(3.8, 1.5, k) + wobble(t * 0.6, 2) * 0.025,
    lerp(13.8, 5.0, k),
  ];
  const look: Vec3 = [lerp(0, 0.1, k), lerp(1.6, 1.3, k), lerp(-2.5, -1.2, k)];
  return { pos, look, roll: wobble(t * 0.5, 4) * 0.004 };
};
