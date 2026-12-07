import { describe, expect, it } from "vitest";
import { route } from "../src/director/route";
import { checkStatic, obstacleDistance } from "../src/engine/collision";
import type { Vec2 } from "../src/lib/geom";
import { LOCATIONS } from "../src/world/locations";
import { sets } from "../src/world/locations/sets";

// Every set, checked before any episode uses it: people can stand on its
// marks and walk between them, and no camera starts inside a wall or under
// the ground. A new set has to pass these before the writers can use it.

const BODY = 0.22; // a person's footprint radius
// Marks people can't walk to on purpose (Abel's upstairs window: he's put there, not walked there).
const ISOLATED: Record<string, string[]> = { bridge: ["window"] };

const clearance = (path: Vec2[], obstacles: (typeof LOCATIONS)[number]["location"]["obstacles"], from: Vec2, to: Vec2) => {
  // The endpoints themselves are checked separately; judge the walk between them.
  let worst = Infinity;
  for (let i = 1; i < path.length; i++) {
    for (let k = 0; k <= 30; k++) {
      const p: Vec2 = [path[i - 1][0] + ((path[i][0] - path[i - 1][0]) * k) / 30, path[i - 1][1] + ((path[i][1] - path[i - 1][1]) * k) / 30];
      if (Math.hypot(p[0] - from[0], p[1] - from[1]) < 0.3 || Math.hypot(p[0] - to[0], p[1] - to[1]) < 0.3) continue;
      for (const o of obstacles) if (!o.cameraOnly) worst = Math.min(worst, obstacleDistance(o, p));
    }
  }
  return worst;
};

describe.each(LOCATIONS.map((l) => [l.location.id, l.location] as const))("set %s", (id, l) => {
  const standing = Object.entries(l.marks).filter(([, m]) => m.heading !== undefined);
  const walkable = standing.filter(([name]) => !(ISOLATED[id] ?? []).includes(name));

  it("no two props overlap (the same check every episode runs)", () => {
    expect(checkStatic(l.obstacles).map((i) => i.detail)).toEqual([]);
  });

  it("has something to draw it", () => {
    expect(sets[id], `no set component for "${id}" in sets.tsx`).toBeDefined();
  });

  it("people can stand on every mark (clear of walls and props)", () => {
    for (const [name, m] of standing) {
      for (const o of l.obstacles) {
        // A low step can be stood next to (or on); water can't.
        if (o.cameraOnly || (o.height !== undefined && o.height <= 0.25 && o.group !== "riverside")) continue;
        expect(obstacleDistance(o, m.at), `${id}.${name} is inside or touching "${o.name}"`).toBeGreaterThan(BODY - 0.08);
      }
      expect(Number.isFinite(l.ground(m.at[0], m.at[1])), `${id}.${name}: no ground`).toBe(true);
    }
  });

  it("every mark can be walked to from the others", () => {
    const [home, ...rest] = walkable;
    for (const [name, m] of rest) {
      const path = route(home[1].at, m.at, l.obstacles, BODY);
      expect(clearance(path, l.obstacles, home[1].at, m.at), `walking ${id}.${home[0]} -> ${id}.${name} goes through something`).toBeGreaterThan(0);
    }
  });

  it("no camera starts inside anything, or under the ground", () => {
    for (const [name, cam] of Object.entries(l.cameras)) {
      const p: Vec2 = [cam.pos[0], cam.pos[2]];
      expect(cam.pos[1], `${id} camera "${name}" is under the ground`).toBeGreaterThan(l.ground(p[0], p[1]) + 0.15);
      for (const o of l.obstacles) {
        const inside = obstacleDistance(o, p) < 0.05;
        const above = o.height !== undefined && cam.pos[1] > o.height + 0.1;
        // Walls of a room the camera looks into are fine to stand outside of; inside one isn't.
        expect(inside && !above, `${id} camera "${name}" is inside "${o.name}"`).toBe(false);
      }
    }
  });
});
