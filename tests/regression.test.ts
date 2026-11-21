import { describe, expect, it } from "vitest";
import { checkMotion } from "../src/engine/motionCheck";
import { lerp } from "../src/lib/math";
import { pathXAtZ } from "../src/world/layout";

// The original vibe-test walk: two easing curves stitched at walkT = 0.8.
// Kept as a regression fixture so the checker is proven to catch this bug.
const oldWalk = (frame: number) => {
  const walkT = Math.min(1, frame / 200);
  const eased = walkT < 0.8 ? walkT * 0.9 : 0.72 + (1 - Math.pow(1 - (walkT - 0.8) / 0.2, 2)) * 0.28;
  const z = lerp(6.2, 0.45, eased);
  return { position: [pathXAtZ(z), 0, z] as [number, number, number], heading: Math.PI };
};

describe("motion checker", () => {
  it("catches the stitched-easing speed jump from the first vibe test", () => {
    const issues = checkMotion(oldWalk, 300, 30);
    expect(issues.some((i) => i.kind === "speed-jump" && i.frame === 161)).toBe(true);
  });
});
