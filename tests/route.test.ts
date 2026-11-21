import { describe, expect, it } from "vitest";
import { route } from "../src/director/route";
import { obstacleDistance } from "../src/engine/collision";
import type { Vec2 } from "../src/lib/geom";
import { square } from "../src/world/locations/square";

const minClearance = (path: Vec2[], r: number) => {
  let worst = Infinity;
  for (let i = 1; i < path.length; i++) {
    for (let k = 0; k <= 40; k++) {
      const p: Vec2 = [path[i - 1][0] + ((path[i][0] - path[i - 1][0]) * k) / 40, path[i - 1][1] + ((path[i][1] - path[i - 1][1]) * k) / 40];
      for (const o of square.obstacles) worst = Math.min(worst, obstacleDistance(o, p) - r);
    }
  }
  return worst;
};

describe("walk routing", () => {
  it("goes straight when nothing is in the way", () => {
    expect(route([1, 1], [2, 2], square.obstacles, 0.4)).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it("detours around the well instead of walking through it", () => {
    const path = route([-3.2, -0.6], [0.4, -0.6], square.obstacles, 0.45);
    expect(path.length).toBeGreaterThan(2);
    expect(minClearance(path, 0.45)).toBeGreaterThan(0);
  });

  it("gets past the bakery step from the door to the sill", () => {
    const path = route(square.marks.bakeryDoor.at, square.marks.sill.at, square.obstacles, 0.45);
    expect(minClearance(path, 0.45)).toBeGreaterThan(0);
  });
});
