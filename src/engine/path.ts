import * as THREE from "three";
import type { Vec2 } from "../world/layout";

export type WalkPath = {
  length: number;
  // Position and facing at a distance along the path (clamped to [0, length]).
  at: (distance: number) => { x: number; z: number; heading: number };
};

// Smooth path through ground waypoints. Uses an arc-length parameterised
// Catmull-Rom curve, so equal distances map to equal ground covered and the
// heading turns smoothly through corners instead of snapping.
export const createPath = (points: Vec2[], tension = 0.5): WalkPath => {
  if (points.length < 2) throw new Error("createPath needs at least 2 points");
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    "centripetal",
    tension,
  );
  curve.arcLengthDivisions = 400;
  const length = curve.getLength();
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();

  return {
    length,
    at: (distance) => {
      const u = Math.min(1, Math.max(0, distance / length));
      curve.getPointAt(u, p);
      curve.getTangentAt(u, tan);
      return { x: p.x, z: p.z, heading: Math.atan2(tan.x, tan.z) };
    },
  };
};
