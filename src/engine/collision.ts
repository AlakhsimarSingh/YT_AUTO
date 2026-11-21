// Automated overlap QA, the spatial twin of motionCheck. Samples every frame
// of a scene and reports anything that sinks into anything else:
//   - an actor walking into a prop or building
//   - two actors overlapping
//   - an actor's feet floating above or sunk below the ground
//   - two static props placed on top of each other
// Arms vs. the character's own body are solved at render time (characters/body.ts).

import { footprint } from "../characters/body";
import type { CharacterLook, CharacterPose } from "../characters/types";
import type { Obstacle, Vec2 } from "../world/layout";

export type OverlapIssue = {
  frame: number; // first frame it happens
  frames: number; // how many frames it lasts
  kind: "actor-obstacle" | "actor-actor" | "ground" | "obstacle-obstacle";
  detail: string;
};

// exempt: obstacles this actor may touch (a villager sitting on the bench is
// "inside" the bench) and whether the feet-on-ground check applies.
export type SceneActor = {
  name: string;
  look: CharacterLook;
  pose: (frame: number) => CharacterPose;
  exempt?: { obstacles?: string[]; ground?: boolean };
};

// Signed distance from a point to an obstacle's edge (negative = inside).
export const obstacleDistance = (o: Obstacle, [x, z]: Vec2): number => {
  switch (o.kind) {
    case "circle":
      return Math.hypot(x - o.c[0], z - o.c[1]) - o.r;
    case "box": {
      const dx = Math.abs(x - o.c[0]) - o.half[0];
      const dz = Math.abs(z - o.c[1]) - o.half[1];
      return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
    }
    case "segment": {
      const [ax, az] = o.a;
      const [bx, bz] = o.b;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      return Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)) - o.r;
    }
  }
};

// Points on an obstacle's outline, for static-vs-static checks.
const outline = (o: Obstacle): Vec2[] => {
  const pts: Vec2[] = [];
  if (o.kind === "circle") {
    for (let i = 0; i < 24; i++) pts.push([o.c[0] + Math.cos(i / 3.82) * o.r, o.c[1] + Math.sin(i / 3.82) * o.r]);
  } else if (o.kind === "box") {
    for (let i = 0; i <= 10; i++) {
      const u = -1 + i / 5;
      pts.push([o.c[0] + u * o.half[0], o.c[1] - o.half[1]], [o.c[0] + u * o.half[0], o.c[1] + o.half[1]]);
      pts.push([o.c[0] - o.half[0], o.c[1] + u * o.half[1]], [o.c[0] + o.half[0], o.c[1] + u * o.half[1]]);
    }
  } else {
    for (let i = 0; i <= 20; i++) pts.push([o.a[0] + ((o.b[0] - o.a[0]) * i) / 20, o.a[1] + ((o.b[1] - o.a[1]) * i) / 20]);
  }
  return pts;
};

export const checkStatic = (all: Obstacle[]): OverlapIssue[] => {
  const issues: OverlapIssue[] = [];
  const obstacles = solid(all);
  for (let i = 0; i < obstacles.length; i++) {
    for (let j = i + 1; j < obstacles.length; j++) {
      const [a, b] = [obstacles[i], obstacles[j]];
      if (a.group && a.group === b.group) continue;
      const hit = outline(a).some((p) => obstacleDistance(b, p) < 0) || outline(b).some((p) => obstacleDistance(a, p) < 0);
      if (hit) issues.push({ frame: 0, frames: 1, kind: "obstacle-obstacle", detail: `${a.name} overlaps ${b.name}` });
    }
  }
  return issues;
};

// Camera-only obstacles (sign boards) don't take part in overlap checks.
const solid = (obstacles: Obstacle[]) => obstacles.filter((o) => !o.cameraOnly);

export const checkOverlaps = (opts: {
  actors: SceneActor[];
  obstacles: Obstacle[];
  frames: number;
  ground: (x: number, z: number) => number;
  // Pairs allowed to touch on purpose (a hug, a handshake), by actor name.
  allowContact?: [string, string][];
}): OverlapIssue[] => {
  const { actors, frames, ground, allowContact = [] } = opts;
  const obstacles = solid(opts.obstacles);
  const radius = actors.map((a) => footprint(a.look));
  const found = new Map<string, OverlapIssue>();
  const report = (key: string, frame: number, kind: OverlapIssue["kind"], detail: string) => {
    const prev = found.get(key);
    if (prev) prev.frames++;
    else found.set(key, { frame, frames: 1, kind, detail });
  };
  const allowed = (a: string, b: string) => allowContact.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

  for (let f = 0; f < frames; f++) {
    const poses = actors.map((a) => a.pose(f));
    poses.forEach((p, i) => {
      const [x, y, z] = p.position;
      const name = actors[i].name;
      const g = ground(x, z);
      const ex = actors[i].exempt;
      if (!ex?.ground && !p.sit && Math.abs(y - g) > 0.01) { // a seated actor is meant to be off their feet
        report(`ground:${name}`, f, "ground", `${name} feet at y=${y.toFixed(3)}, ground at ${g.toFixed(3)} (${y > g ? "floating" : "sunk"})`);
      }
      for (const o of obstacles) {
        if (ex?.obstacles?.includes(o.name)) continue;
        const d = obstacleDistance(o, [x, z]) - radius[i];
        if (d < 0) report(`obs:${name}:${o.name}`, f, "actor-obstacle", `${name} is ${(-d).toFixed(2)} inside ${o.name}`);
      }
      for (let j = i + 1; j < poses.length; j++) {
        if (allowed(name, actors[j].name)) continue;
        const q = poses[j].position;
        const d = Math.hypot(x - q[0], z - q[2]) - radius[i] - radius[j];
        if (d < 0) report(`act:${name}:${actors[j].name}`, f, "actor-actor", `${name} and ${actors[j].name} overlap by ${(-d).toFixed(2)}`);
      }
    });
  }
  return [...checkStatic(obstacles), ...found.values()];
};
