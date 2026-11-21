// Walk routing. A script says "walk to the sill"; this finds a path that
// keeps the actor's footprint clear of every obstacle, detouring around
// corners where needed (shortest path over a small visibility graph).

import { obstacleDistance } from "../engine/collision";
import type { Vec2 } from "../lib/geom";
import type { Obstacle } from "../world/layout";

const MARGIN = 0.06;
const STEP = 0.05;

const clearOf = (obstacles: Obstacle[], radius: number) => {
  // Obstacles an endpoint already stands next to can't be avoided by routing;
  // the walk may leave/approach them as long as it doesn't get closer.
  return (a: Vec2, b: Vec2, ignore: Set<Obstacle>) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
    for (let i = 0; i <= n; i++) {
      const p: Vec2 = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      for (const o of obstacles) {
        if (!ignore.has(o) && obstacleDistance(o, p) < radius + MARGIN) return false;
      }
    }
    return true;
  };
};

// Points just outside each obstacle, where a path can turn a corner.
const corners = (o: Obstacle, r: number): Vec2[] => {
  const k = r + MARGIN + 0.12;
  if (o.kind === "box") {
    const out: Vec2[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push([o.c[0] + sx * (o.half[0] + k * 0.75), o.c[1] + sz * (o.half[1] + k * 0.75)]);
    return out;
  }
  if (o.kind === "circle") {
    return Array.from({ length: 8 }, (_, i) => [o.c[0] + Math.cos((i * Math.PI) / 4) * (o.r + k * 1.08), o.c[1] + Math.sin((i * Math.PI) / 4) * (o.r + k * 1.08)] as Vec2);
  }
  const dx = o.b[0] - o.a[0];
  const dz = o.b[1] - o.a[1];
  const l = Math.hypot(dx, dz) || 1;
  const [ux, uz] = [dx / l, dz / l];
  const e = o.r + k;
  return [
    [o.a[0] - ux * e - uz * e, o.a[1] - uz * e + ux * e],
    [o.a[0] - ux * e + uz * e, o.a[1] - uz * e - ux * e],
    [o.b[0] + ux * e - uz * e, o.b[1] + uz * e + ux * e],
    [o.b[0] + ux * e + uz * e, o.b[1] + uz * e - ux * e],
  ];
};

export class RouteError extends Error {}

export const route = (from: Vec2, to: Vec2, all: Obstacle[], radius: number): Vec2[] => {
  const obstacles = all.filter((o) => !o.cameraOnly); // walk right past sign boards
  const clear = clearOf(obstacles, radius);
  const near = (p: Vec2) => new Set(obstacles.filter((o) => obstacleDistance(o, p) < radius + MARGIN));
  const ignore = new Set([...near(from), ...near(to)]);
  if (clear(from, to, ignore)) return [from, to];

  const nodes: Vec2[] = [from, to, ...obstacles.flatMap((o) => corners(o, radius)).filter((p) => near(p).size === 0)];
  // Dijkstra with lazily checked edges.
  const dist = nodes.map(() => Infinity);
  const prev = nodes.map(() => -1);
  const done = nodes.map(() => false);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    if (u === 1) break;
    done[u] = true;
    for (let v = 0; v < nodes.length; v++) {
      if (done[v] || v === u) continue;
      const d = dist[u] + Math.hypot(nodes[v][0] - nodes[u][0], nodes[v][1] - nodes[u][1]);
      if (d < dist[v] && clear(nodes[u], nodes[v], ignore)) {
        dist[v] = d;
        prev[v] = u;
      }
    }
  }
  if (dist[1] === Infinity) throw new RouteError(`No clear path from (${from.map((n) => n.toFixed(2))}) to (${to.map((n) => n.toFixed(2))})`);
  const path: Vec2[] = [];
  for (let i = 1; i >= 0; i = prev[i]) path.unshift(nodes[i]);
  return path;
};
