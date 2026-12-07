import { lerp } from "../lib/math";
import type { CharacterPose, FaceState } from "./types";

export const emotions = {
  neutral: { browAngle: 0, browHeight: 0, eyeOpen: 1, happyEyes: 0, mouthCurve: 0.25, mouthOpen: 0, mouthWidth: 1, blush: 0.4 },
  happy: { browAngle: 0.1, browHeight: 0.015, eyeOpen: 1, happyEyes: 0, mouthCurve: 1, mouthOpen: 0, mouthWidth: 1.15, blush: 0.7 },
  joyful: { browAngle: 0.15, browHeight: 0.02, eyeOpen: 1, happyEyes: 1, mouthCurve: 1, mouthOpen: 0.55, mouthWidth: 1.2, blush: 0.9 },
  sad: { browAngle: 0.5, browHeight: 0.005, eyeOpen: 0.75, happyEyes: 0, mouthCurve: -0.8, mouthOpen: 0, mouthWidth: 0.9, blush: 0.2 },
  angry: { browAngle: -0.55, browHeight: -0.015, eyeOpen: 0.78, happyEyes: 0, mouthCurve: -0.7, mouthOpen: 0, mouthWidth: 1.05, blush: 0.35 },
  surprised: { browAngle: 0.15, browHeight: 0.045, eyeOpen: 1.3, happyEyes: 0, mouthCurve: 0, mouthOpen: 0.7, mouthWidth: 0.7, blush: 0.3 },
  worried: { browAngle: 0.42, browHeight: 0.02, eyeOpen: 1.05, happyEyes: 0, mouthCurve: -0.45, mouthOpen: 0, mouthWidth: 0.8, blush: 0.25 },
  // Distrust, not a smirk: narrowed eyes, lips pressed flat (a smile here read as smug).
  suspicious: { browAngle: -0.3, browHeight: -0.01, eyeOpen: 0.5, happyEyes: 0, mouthCurve: -0.05, mouthOpen: 0, mouthWidth: 0.7, blush: 0.2 },
  shy: { browAngle: 0.28, browHeight: 0.01, eyeOpen: 0.85, happyEyes: 0.4, mouthCurve: 0.55, mouthOpen: 0, mouthWidth: 0.8, blush: 1 },
} satisfies Record<string, FaceState>;

export type Emotion = keyof typeof emotions;

export const blendFace = (a: FaceState, b: FaceState, t: number): FaceState => ({
  browAngle: lerp(a.browAngle, b.browAngle, t),
  browHeight: lerp(a.browHeight, b.browHeight, t),
  eyeOpen: lerp(a.eyeOpen, b.eyeOpen, t),
  happyEyes: lerp(a.happyEyes, b.happyEyes, t),
  mouthCurve: lerp(a.mouthCurve, b.mouthCurve, t),
  mouthOpen: lerp(a.mouthOpen, b.mouthOpen, t),
  mouthWidth: lerp(a.mouthWidth, b.mouthWidth, t),
  blush: lerp(a.blush, b.blush, t),
});

export const restPose = (overrides: Partial<CharacterPose> = {}): CharacterPose => ({
  position: [0, 0, 0],
  heading: 0,
  walkPhase: 0,
  walk: 0,
  lean: 0,
  headYaw: 0,
  headPitch: 0,
  headRoll: 0,
  blink: 0,
  talk: 0,
  face: emotions.neutral,
  gesture: { name: "idle", weight: 0, time: 0 },
  time: 0,
  ...overrides,
});

// Natural blinking: deterministic pseudo-random intervals of 2.5–5s.
export const autoBlink = (frame: number, fps: number, seed = 0) => {
  let t = (seed % 7) * 0.37 * fps;
  let i = 0;
  while (t < frame + 4) {
    const gap = (2.5 + (Math.sin((i + 1) * 12.9898 + seed * 78.233) * 0.5 + 0.5) * 2.5) * fps;
    if (Math.abs(frame - t) < 3) return 1 - Math.abs(frame - t) / 3;
    t += gap;
    i++;
  }
  return 0;
};
