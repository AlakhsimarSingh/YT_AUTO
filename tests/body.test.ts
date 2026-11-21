import { describe, expect, it } from "vitest";
import { armClearance, CLEARANCE, poseArms } from "../src/characters/body";
import { cast } from "../src/characters/cast";
import { restPose } from "../src/characters/expressions";
import type { GestureName } from "../src/characters/types";

const gestures: GestureName[] = ["idle", "wave", "point", "handsOnHips", "shrug", "handToChest", "think", "cheer"];
const phases = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);

describe("arms never sink into the body", () => {
  it("regression: the checker catches the Mayor's unresolved arm inside his belly", () => {
    const naive = { x: 0, y: 0, out: 0.27 };
    expect(armClearance(cast.mayor, 1, naive, 0.64, 0)).toBeLessThan(0);
  });

  for (const [id, look] of Object.entries(cast)) {
    it(`${id}: every gesture, idle and walking, clears the body`, () => {
      const bad: string[] = [];
      for (const g of gestures) {
        for (const walk of [0, 1]) {
          for (const walkPhase of walk ? phases : [0]) {
            const pose = restPose({ walk, walkPhase, gesture: { name: g, weight: 1, time: 0.4 } });
            const arms = poseArms(look, pose);
            for (const side of [1, -1] as const) {
              const c = armClearance(look, side, side === 1 ? arms.L : arms.R, arms.shoulderY, arms.tilt);
              if (c < CLEARANCE - 1e-3) bad.push(`${g} walk=${walk} phase=${walkPhase.toFixed(2)} side=${side}: ${c.toFixed(3)}`);
            }
          }
        }
      }
      expect(bad, bad.join("\n")).toEqual([]);
    });

    it(`${id}: the collision push is smooth through a walk cycle (no arm pops)`, () => {
      // Sampled finely: smooth motion shrinks to ~0.002 per step, a pop doesn't.
      const STEPS = 2000;
      let prev = poseArms(look, restPose({ walk: 1, walkPhase: 0 }));
      let worst = 0;
      for (let i = 1; i <= STEPS; i++) {
        const cur = poseArms(look, restPose({ walk: 1, walkPhase: (i / STEPS) * Math.PI * 2 }));
        for (const k of ["L", "R"] as const) {
          worst = Math.max(worst, Math.abs(cur[k].out - prev[k].out), Math.abs(cur[k].x - prev[k].x));
        }
        prev = cur;
      }
      expect(worst).toBeLessThan(0.01);
    });
  }
});
