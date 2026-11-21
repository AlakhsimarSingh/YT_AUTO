// Pure timeline for the cast lineup review sheet (testable, no React).

import { cast, type CastId } from "../characters/cast";
import { autoBlink, emotions, restPose, type Emotion } from "../characters/expressions";
import type { CharacterPose, GestureName } from "../characters/types";
import { groundHeight } from "../world/terrain";

export const DURATION = 90;

export const lineup: { id: CastId; gesture: GestureName; emotion: Emotion }[] = [
  { id: "mira", gesture: "wave", emotion: "happy" },
  { id: "tobin", gesture: "think", emotion: "suspicious" },
  { id: "june", gesture: "handsOnHips", emotion: "joyful" },
  { id: "rowan", gesture: "handToChest", emotion: "shy" },
  { id: "pip", gesture: "cheer", emotion: "joyful" },
  { id: "mayor", gesture: "point", emotion: "surprised" },
];

const SPACING = 1.45;
const Z = 1.5;

export const lineupPose = (i: number, frame: number, fps: number): CharacterPose => {
  const t = frame / fps;
  const x = (i - (lineup.length - 1) / 2) * SPACING;
  return restPose({
    position: [x, groundHeight(x, Z), Z],
    headYaw: -x * 0.04,
    blink: autoBlink(frame, fps, i + 3),
    face: emotions[lineup[i].emotion],
    gesture: { name: lineup[i].gesture, weight: 1, time: t + i },
    time: t + i * 0.7,
  });
};

export const lineupActors = (fps: number) =>
  lineup.map(({ id }, i) => ({ name: id, look: cast[id], pose: (f: number) => lineupPose(i, f, fps) }));

export const LINEUP_Z = Z;
