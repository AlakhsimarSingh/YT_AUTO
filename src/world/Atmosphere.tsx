import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mulberry32, smoothstep, wobble } from "../lib/math";
import type { Palette } from "../lib/palette";
import type { Vec3 } from "./layout";

type TimeProps = { frame: number; fps: number };

// Glowing pollen / dust motes drifting in the low sun. Fully deterministic:
// each mote's position is a closed-form function of time.
export const Motes: React.FC<TimeProps & { palette: Palette; count?: number; center: Vec3; spread: Vec3 }> = ({
  palette,
  frame,
  fps,
  count = 90,
  center,
  spread,
}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const rand = mulberry32(5);
    return Array.from({ length: count }, () => ({
      x: (rand() - 0.5) * spread[0],
      y: rand() * spread[1],
      z: (rand() - 0.5) * spread[2],
      s: 0.005 + rand() * 0.009,
      p: rand() * 100,
      speed: 0.15 + rand() * 0.25,
    }));
  }, [count, spread]);
  const t = frame / fps;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Object3D();
    seeds.forEach((s, i) => {
      const y = ((s.y + t * s.speed * 0.25) % spread[1]) + 0.2;
      m.position.set(
        center[0] + s.x + wobble(t * s.speed, s.p) * 0.6,
        center[1] + y,
        center[2] + s.z + wobble(t * s.speed * 0.8, s.p + 3) * 0.5,
      );
      // twinkle
      m.scale.setScalar(s.s * (0.6 + 0.4 * Math.sin(t * 2.2 + s.p)));
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [t, seeds, center, spread]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 4]} />
      <meshBasicMaterial color={palette.firefly} toneMapped={false} transparent opacity={0.7} />
    </instancedMesh>
  );
};

// Leaves drifting down from the tree canopy, tumbling as they fall.
export const FallingLeaves: React.FC<TimeProps & { palette: Palette; origin: Vec3; count?: number }> = ({
  palette,
  frame,
  fps,
  origin,
  count = 28,
}) => {
  const leaves = useMemo(() => {
    const rand = mulberry32(11);
    return Array.from({ length: count }, () => ({
      ox: (rand() - 0.5) * 2.6,
      oz: (rand() - 0.5) * 2.6,
      start: rand() * 10,
      period: 6 + rand() * 4,
      drift: 0.8 + rand() * 1.8,
      spin: 1 + rand() * 3,
      color: palette.leaves[Math.floor(rand() * 3)],
      p: rand() * 10,
    }));
  }, [count, palette]);
  const t = frame / fps;

  return (
    <group position={origin}>
      {leaves.map((l, i) => {
        const k = (((t + l.start) % l.period) + l.period) % l.period / l.period; // 0..1 fall progress
        const y = 4.2 - k * 4.15;
        const x = l.ox + k * l.drift + Math.sin(k * 9 + l.p) * 0.35;
        const z = l.oz + k * l.drift * 0.6 + Math.cos(k * 7 + l.p) * 0.25;
        const fade = smoothstep(0, 0.05, k) * (1 - smoothstep(0.93, 1, k));
        return (
          <mesh
            key={i}
            position={[x, Math.max(y, 0.03), z]}
            rotation={[t * l.spin + l.p, t * l.spin * 0.7, Math.sin(t * 3 + l.p) * 0.8]}
            scale={fade}
            castShadow
          >
            <planeGeometry args={[0.13, 0.09]} />
            <meshStandardMaterial color={l.color} side={THREE.DoubleSide} roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
};

// Radial-gradient puff texture, generated once in code.
const usePuffTexture = () =>
  useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

// Soft chimney smoke: billboarded puffs rise, swell, drift with the wind
// and fade out.
export const ChimneySmoke: React.FC<TimeProps & { palette: Palette; origin: Vec3; puffs?: number }> = ({
  palette,
  frame,
  fps,
  origin,
  puffs = 22,
}) => {
  const map = usePuffTexture();
  const t = frame / fps;
  const period = 8;
  return (
    <group position={origin}>
      {Array.from({ length: puffs }, (_, i) => {
        const k = (((t + (i * period) / puffs) % period) + period) % period / period;
        const y = k * 3.8;
        const x = k * k * 2.2 + wobble(t * 0.5, i) * 0.18 * k;
        const size = 0.35 + k * 1.6;
        const opacity = smoothstep(0, 0.1, k) * (1 - smoothstep(0.35, 1, k)) * 0.32;
        return (
          <sprite key={i} position={[x, y, 0]} scale={[size, size, 1]}>
            <spriteMaterial
              map={map}
              color={palette.smoke}
              transparent
              opacity={opacity}
              depthWrite={false}
              rotation={i * 1.7 + t * 0.15}
            />
          </sprite>
        );
      })}
    </group>
  );
};
