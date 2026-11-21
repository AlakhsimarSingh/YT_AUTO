import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mulberry32, noise2, wobble } from "../lib/math";
import type { Palette } from "../lib/palette";
import { groundHeight } from "./Ground";
import { distanceToPath, type Vec3 } from "./layout";

// Lit to suit the time of day: a soft glow in daylight, a real light at night.
export const Lantern: React.FC<{ palette: Palette; position: Vec3; glow?: number }> = ({
  palette,
  position,
  glow = 4 * palette.light.lanterns,
}) => (
  <group position={position}>
    <mesh position={[0, 0.85, 0]} castShadow>
      <cylinderGeometry args={[0.05, 0.07, 1.7, 6]} />
      <meshStandardMaterial color={palette.timber} roughness={0.9} />
    </mesh>
    <mesh position={[0.18, 1.68, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.03, 0.03, 0.4, 5]} />
      <meshStandardMaterial color={palette.timber} />
    </mesh>
    <group position={[0.34, 1.48, 0]}>
      <mesh>
        <boxGeometry args={[0.2, 0.26, 0.2]} />
        <meshStandardMaterial
          color={palette.lanternGlow}
          emissive={palette.lanternGlow}
          emissiveIntensity={glow}
          transparent
          opacity={0.92}
        />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <coneGeometry args={[0.17, 0.12, 4]} />
        <meshStandardMaterial color="#3c2b22" />
      </mesh>
      <pointLight color={palette.lanternGlow} intensity={2.4 * palette.light.lanterns} distance={palette.light.lanterns > 1 ? 7 : 4} decay={2} />
    </group>
  </group>
);

export const Fence: React.FC<{ palette: Palette; from: [number, number]; to: [number, number] }> = ({
  palette,
  from,
  to,
}) => {
  const posts = useMemo(() => {
    const n = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 1.1) + 1);
    return Array.from({ length: n }, (_, i) => {
      const k = i / (n - 1);
      const x = from[0] + (to[0] - from[0]) * k;
      const z = from[1] + (to[1] - from[1]) * k;
      return { x, z, y: groundHeight(x, z), tilt: Math.sin(i * 2.7) * 0.06 };
    });
  }, [from, to]);
  const angle = Math.atan2(to[0] - from[0], to[1] - from[1]);
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const mid: Vec3 = [(from[0] + to[0]) / 2, groundHeight((from[0] + to[0]) / 2, (from[1] + to[1]) / 2), (from[1] + to[1]) / 2];

  return (
    <group>
      {posts.map((p, i) => (
        <mesh key={i} position={[p.x, p.y + 0.45, p.z]} rotation={[p.tilt, 0, p.tilt * 0.5]} castShadow>
          <boxGeometry args={[0.1, 0.9, 0.1]} />
          <meshStandardMaterial color={palette.timber} roughness={1} flatShading />
        </mesh>
      ))}
      {[0.35, 0.68].map((h) => (
        <mesh key={h} position={[mid[0], mid[1] + h, mid[2]]} rotation={[0, angle, 0]} castShadow>
          <boxGeometry args={[0.05, 0.08, len]} />
          <meshStandardMaterial color={palette.timber} roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

// Instanced grass tufts and wildflowers scattered around the yard,
// kept off the path. Tufts sway with a travelling wind wave.
export type MeadowArea = { x0: number; x1: number; z0: number; z1: number };
// Module constants so the instance layout is memoised, not rebuilt per frame.
const VIBE_AREA: MeadowArea = { x0: -13, x1: 13, z0: -12, z1: 14 };
const vibeTestKeepOut = (x: number, z: number) =>
  distanceToPath(x, z) < 0.75 || (Math.abs(x) < 2.3 && z < -3 && z > -6.8); // path, cottage footprint

export const Meadow: React.FC<{
  palette: Palette;
  frame: number;
  fps: number;
  area?: MeadowArea;
  keepOut?: (x: number, z: number) => boolean;
  height?: (x: number, z: number) => number;
  tuftCount?: number;
  flowerCount?: number;
}> = ({
  palette,
  frame,
  fps,
  area = VIBE_AREA,
  keepOut = vibeTestKeepOut,
  height = groundHeight,
  tuftCount = 2600,
  flowerCount = 260,
}) => {
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const flowerRef = useRef<THREE.InstancedMesh>(null);

  const { tufts, flowers } = useMemo(() => {
    const rand = mulberry32(42);
    const pick = () => [area.x0 + rand() * (area.x1 - area.x0), area.z0 + rand() * (area.z1 - area.z0)];
    const tufts: { x: number; z: number; y: number; s: number; r: number }[] = [];
    for (let tries = 0; tufts.length < tuftCount && tries < tuftCount * 20; tries++) {
      const [x, z] = pick();
      if (keepOut(x, z)) continue;
      tufts.push({ x, z, y: height(x, z), s: 0.45 + rand() * 0.6, r: rand() * Math.PI });
    }
    const flowers: { x: number; z: number; y: number; c: THREE.Color }[] = [];
    const flowerColors = ["#fff4e6", "#ffd36e", "#f6b2c8", "#e8758a", "#c9b6ff"].map((c) => new THREE.Color(c));
    for (let tries = 0; flowers.length < flowerCount && tries < flowerCount * 40; tries++) {
      const [x, z] = pick();
      if (keepOut(x, z) || noise2(x * 2, z * 2) < 0.1) continue;
      flowers.push({ x, z, y: height(x, z), c: flowerColors[Math.floor(rand() * flowerColors.length)] });
    }
    return { tufts, flowers };
  }, [area, keepOut, height, tuftCount, flowerCount]);

  const t = frame / fps;

  useLayoutEffect(() => {
    const m = new THREE.Object3D();
    const g = grassRef.current;
    if (g) {
      tufts.forEach((p, i) => {
        const wind = Math.sin(t * 1.6 - p.x * 0.35 - p.z * 0.2) * 0.12 + wobble(t, p.r) * 0.05;
        m.position.set(p.x, p.y + 0.12 * p.s, p.z);
        m.rotation.set(wind * 0.5, p.r, wind);
        m.scale.set(p.s, p.s, p.s);
        m.updateMatrix();
        g.setMatrixAt(i, m.matrix);
      });
      g.instanceMatrix.needsUpdate = true;
    }
    const f = flowerRef.current;
    if (f) {
      flowers.forEach((p, i) => {
        m.position.set(p.x + Math.sin(t * 1.6 - p.x * 0.35) * 0.015, p.y + 0.16, p.z);
        m.rotation.set(0, 0, 0);
        m.scale.setScalar(1);
        m.updateMatrix();
        f.setMatrixAt(i, m.matrix);
        f.setColorAt(i, p.c);
      });
      f.instanceMatrix.needsUpdate = true;
      if (f.instanceColor) f.instanceColor.needsUpdate = true;
    }
  }, [t, tufts, flowers]);

  return (
    <group>
      <instancedMesh ref={grassRef} args={[undefined, undefined, tufts.length]} castShadow receiveShadow>
        <coneGeometry args={[0.04, 0.24, 3]} />
        <meshStandardMaterial color={palette.grassLight} roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={flowerRef} args={[undefined, undefined, flowers.length]}>
        <icosahedronGeometry args={[0.032, 0]} />
        <meshStandardMaterial roughness={0.8} flatShading />
      </instancedMesh>
    </group>
  );
};

// Distant hills and a treeline that fade into the fog for depth.
export const Backdrop: React.FC<{ palette: Palette }> = ({ palette }) => {
  const trees = useMemo(() => {
    const rand = mulberry32(99);
    return Array.from({ length: 70 }, () => {
      const a = -Math.PI * 0.95 + rand() * Math.PI * 0.9; // behind the cottage
      const r = 22 + rand() * 22;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 4;
      return { x, z, y: groundHeight(x, z), h: 2.5 + rand() * 3, c: palette.leaves[Math.floor(rand() * palette.leaves.length)] };
    });
  }, [palette]);

  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, t.y, t.z]}>
          <mesh position={[0, t.h * 0.55, 0]}>
            <coneGeometry args={[t.h * 0.32, t.h, 6]} />
            <meshStandardMaterial color={i % 3 === 0 ? palette.grassDark : t.c} roughness={1} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
};
