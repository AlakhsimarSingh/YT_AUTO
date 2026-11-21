// Fixed positions for the vibe-test corner of the village. When the village
// grows, this becomes the location registry that scripts refer to by name.

export type Vec2 = [number, number]; // [x, z]
export type Vec3 = [number, number, number];

export const cottage = {
  position: [0, 0, -5] as Vec3,
  width: 4,
  depth: 3.2,
  doorZ: -3.4,
};

export const tree = { position: [-3.6, 0, -2.2] as Vec3 };
export const trees: { position: Vec3; scale: number; seed?: number }[] = [
  { position: tree.position, scale: 1 },
  { position: [5.2, 0, -8.5], scale: 1.25, seed: 21 },
];
export const lantern = { position: [2.05, 0, -0.5] as Vec3 };
export const fences: [Vec2, Vec2][] = [
  [
    [-2.2, 7],
    [-2.6, -1.2],
  ],
  [
    [2.6, 2.4],
    [3.4, 9],
  ],
];

// Solid footprints on the ground plane. The scene renders from the same data
// above, and the overlap QA (engine/collision.ts) checks actors against these.
// `group` marks parts of one object (a cottage and its step) that touch on purpose.
// `height` is how tall it is, for camera line-of-sight (default: box 3.5, else 1.5).
// `cameraOnly`: something people can stand right next to (a sign board) but
// the camera shouldn't shoot through. Ignored by walking and overlap checks.
export type Obstacle = { name: string; group?: string; height?: number; cameraOnly?: boolean } & (
  | { kind: "circle"; c: Vec2; r: number }
  | { kind: "box"; c: Vec2; half: Vec2 }
  | { kind: "segment"; a: Vec2; b: Vec2; r: number }
);

const front = cottage.position[2] + cottage.depth / 2;
export const obstacles: Obstacle[] = [
  {
    name: "cottage",
    group: "cottage",
    kind: "box",
    c: [cottage.position[0], cottage.position[2]],
    half: [(cottage.width + 0.2) / 2, (cottage.depth + 0.2) / 2],
  },
  { name: "cottage step", group: "cottage", kind: "box", c: [cottage.position[0], front + 0.38], half: [0.6, 0.3], height: 0.2 }, // the stone is 16 cm
  ...trees.map((t, i) => ({ name: `tree ${i + 1}`, kind: "circle" as const, c: [t.position[0], t.position[2]] as Vec2, r: 0.3 * t.scale })),
  { name: "lantern post", kind: "circle", c: [lantern.position[0], lantern.position[2]], r: 0.08 },
  ...fences.map(([a, b], i) => ({ name: `fence ${i + 1}`, kind: "segment" as const, a, b, r: 0.08 })),
];

// Dirt path from the foreground up to the cottage door.
export const pathPoints: Vec2[] = [
  [1.4, 14],
  [0.9, 9],
  [0.3, 5],
  [0.05, 1.5],
  [0, -3.4],
];

export const distanceToPath = (x: number, z: number) => {
  let best = Infinity;
  for (let i = 0; i < pathPoints.length - 1; i++) {
    const [ax, az] = pathPoints[i];
    const [bx, bz] = pathPoints[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + dx * t;
    const pz = az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
};

// X of the path centerline at a given z (the path runs monotonically in z).
export const pathXAtZ = (z: number) => {
  for (let i = 0; i < pathPoints.length - 1; i++) {
    const [ax, az] = pathPoints[i];
    const [bx, bz] = pathPoints[i + 1];
    if (z <= az && z >= bz) return ax + ((z - az) / (bz - az)) * (bx - ax);
  }
  return z > pathPoints[0][1] ? pathPoints[0][0] : pathPoints[pathPoints.length - 1][0];
};

// Point along the path polyline, t in [0, 1] by arc length.
export const pointOnPath = (t: number): { x: number; z: number; heading: number } => {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 0; i < pathPoints.length - 1; i++) {
    const [ax, az] = pathPoints[i];
    const [bx, bz] = pathPoints[i + 1];
    const l = Math.hypot(bx - ax, bz - az);
    lengths.push(l);
    total += l;
  }
  let d = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i] || i === lengths.length - 1) {
      const [ax, az] = pathPoints[i];
      const [bx, bz] = pathPoints[i + 1];
      const k = Math.min(1, d / lengths[i]);
      return {
        x: ax + (bx - ax) * k,
        z: az + (bz - az) * k,
        heading: Math.atan2(bx - ax, bz - az),
      };
    }
    d -= lengths[i];
  }
  return { x: 0, z: 0, heading: 0 };
};
