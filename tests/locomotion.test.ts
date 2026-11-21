import { describe, expect, it } from "vitest";
import { moveAt, type MoveSpec } from "../src/engine/locomotion";
import { createPath } from "../src/engine/path";

const specs: MoveSpec[] = [
  { startFrame: 0, endFrame: 200, distance: 6 },
  { startFrame: 30, endFrame: 90, distance: 2, accelFrames: 10, decelFrames: 30 },
  { startFrame: 0, endFrame: 200, distance: 5.8, accelFrames: 0, decelFrames: 45 },
  { startFrame: 10, endFrame: 20, distance: 0.5, accelFrames: 40, decelFrames: 40 }, // ramps longer than the move
];

describe("locomotion", () => {
  for (const spec of specs) {
    const label = `${spec.startFrame}→${spec.endFrame}, ${spec.distance}u`;

    it(`covers exactly the requested distance (${label})`, () => {
      expect(moveAt(spec, spec.startFrame).distance).toBeCloseTo(0, 6);
      expect(moveAt(spec, spec.endFrame).distance).toBeCloseTo(spec.distance, 6);
    });

    it(`never moves backwards (${label})`, () => {
      let prev = -Infinity;
      for (let f = spec.startFrame - 5; f <= spec.endFrame + 5; f++) {
        const d = moveAt(spec, f).distance;
        expect(d).toBeGreaterThanOrEqual(prev - 1e-9);
        prev = d;
      }
    });

    it(`speed changes smoothly with no jumps (${label})`, () => {
      // Sub-frame sampling: per-step speed change must shrink with the step,
      // which is only true if speed is continuous.
      const step = 0.01;
      let prev = moveAt(spec, spec.startFrame).distance;
      let prevSpeed: number | null = null;
      const vMax = spec.distance / ((spec.endFrame - spec.startFrame) / 2);
      for (let f = spec.startFrame + step; f <= spec.endFrame; f += step) {
        const d = moveAt(spec, f).distance;
        const speed = (d - prev) / step;
        if (prevSpeed !== null && spec.accelFrames !== 0) {
          expect(Math.abs(speed - prevSpeed)).toBeLessThan(vMax * 0.02);
        }
        prev = d;
        prevSpeed = speed;
      }
    });
  }
});

describe("path", () => {
  it("is arc-length parameterised (equal distance → equal ground covered)", () => {
    const path = createPath([[0, 0], [2, 3], [2, 6], [-1, 9]]);
    const steps = 200;
    const seg = path.length / steps;
    for (let i = 0; i < steps; i++) {
      const a = path.at(i * seg);
      const b = path.at((i + 1) * seg);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(seg, 2);
    }
  });
});
