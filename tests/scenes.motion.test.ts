import { describe, expect, it } from "vitest";
import { checkMotion } from "../src/engine/motionCheck";
import * as vibeTest from "../src/scenes/vibeTest.timeline";

// Every actor in every scene must pass the motion check before rendering.
// When the director engine lands, episodes are registered here automatically.
const FPS = 30;
const scenes = [
  { name: "VibeTest", duration: vibeTest.DURATION, actors: { mira: vibeTest.miraPose } },
];

describe("scene motion QA", () => {
  for (const scene of scenes) {
    for (const [actor, poseAt] of Object.entries(scene.actors)) {
      it(`${scene.name} / ${actor}: no speed jumps, teleports or heading snaps`, () => {
        const issues = checkMotion((f) => poseAt(f, FPS), scene.duration, FPS);
        expect(issues, issues.map((i) => `frame ${i.frame}: ${i.kind} (${i.detail})`).join("\n")).toEqual([]);
      });
    }
  }
});
