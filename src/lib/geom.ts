export type Vec2 = [number, number]; // [x, z]

// Distance from (x, z) to a polyline (a path's centreline).
export const polylineDistance =
  (points: Vec2[]) =>
  (x: number, z: number): number => {
    let best = Infinity;
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i];
      const [bx, bz] = points[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
    }
    return best;
  };

// Shortest signed difference between two angles, in (-PI, PI].
export const angleDelta = (from: number, to: number) => {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
};
