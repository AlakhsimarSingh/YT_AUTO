import { useMemo } from "react";
import { mulberry32, noise2 } from "../../lib/math";
import { Motes } from "../Atmosphere";
import { Cottage } from "../Cottage";
import { Ground } from "../Ground";
import { Meadow, type MeadowArea } from "../Props";
import { Tree } from "../Tree";
import type { Vec3 } from "../layout";
import { BENCH, CHURCH, CREST_R, hillGround, OAK, POND, POSTS, VALLEY_FLOOR, VILLAGE } from "./hill";
import type { SetProps } from "./sets";

type P = { palette: SetProps["palette"] };

// A string of paper lanterns hung between two points, sagging in the middle.
const LanternString: React.FC<P & { from: Vec3; to: Vec3; count: number; frame: number; fps: number; seed: number }> = ({ palette, from, to, count, frame, fps, seed }) => {
  const lit = palette.light.lanterns;
  const t = frame / fps;
  const colors = ["#ffcf7a", "#ff9e6e", "#ffe2a8", "#f7b0c0"];
  const points = Array.from({ length: count }, (_, i) => {
    const k = (i + 1) / (count + 1);
    const sag = Math.sin(Math.PI * k) * 0.45;
    return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k - sag, from[2] + (to[2] - from[2]) * k] as Vec3;
  });
  // The wire, in short pieces following the sag.
  const wire = [from, ...points, to];
  return (
    <group>
      {wire.slice(1).map((b, i) => {
        const a = wire[i];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
        const pitch = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
        return (
          <mesh key={i} position={mid} rotation={[-pitch, yaw, 0]}>
            <boxGeometry args={[0.008, 0.008, len]} />
            <meshStandardMaterial color="#2a1e18" />
          </mesh>
        );
      })}
      {points.map((p, i) => {
        const sway = Math.sin(t * 1.2 + i * 1.7 + seed) * 0.04;
        const c = colors[(i + seed) % colors.length];
        return (
          <group key={i} position={p} rotation={[sway, 0, sway * 0.7]}>
            <mesh position={[0, -0.14, 0]}>
              <sphereGeometry args={[0.1, 12, 10]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.6 + 2.2 * lit} transparent opacity={0.93} />
            </mesh>
            <mesh position={[0, -0.02, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.03, 8]} />
              <meshStandardMaterial color="#3a2a20" />
            </mesh>
          </group>
        );
      })}
      {lit > 0.8 && <pointLight position={points[Math.floor(count / 2)]} color="#ffc27a" intensity={1.4 * lit} distance={6} decay={1.8} />}
    </group>
  );
};

const Post: React.FC<{ at: [number, number]; height: number }> = ({ at, height }) => (
  <mesh position={[at[0], hillGround(at[0], at[1]) + height / 2, at[1]]} castShadow>
    <cylinderGeometry args={[0.05, 0.07, height, 6]} />
    <meshStandardMaterial color="#6e5240" roughness={1} />
  </mesh>
);

// The village below: small houses with lit windows, a church, the millpond.
const Village: React.FC<P> = ({ palette }) => (
  <group>
    {VILLAGE.map((h, i) => (
      <Cottage key={i} palette={palette} position={[h.at[0], VALLEY_FLOOR, h.at[1]]} width={h.w} depth={h.d} rotationY={h.rot} windowGlow={1.8} />
    ))}
    {/* the church: nave and spire */}
    <group position={CHURCH}>
      <mesh position={[0, 1.6, 0]} castShadow>
        <boxGeometry args={[2.4, 3.2, 4.6]} />
        <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 3.9, 2.0]}>
        <boxGeometry args={[1.3, 4.4, 1.3]} />
        <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 7.3, 2.0]}>
        <coneGeometry args={[1.0, 2.6, 4]} />
        <meshStandardMaterial color={palette.roofDark} roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 4.6, 2.66]}>
        <circleGeometry args={[0.3, 16]} />
        <meshStandardMaterial color="#f4ead6" emissive={palette.windowGlow} emissiveIntensity={0.5 * palette.light.windows} />
      </mesh>
    </group>
    <mesh position={POND} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[3.4, 24]} />
      <meshStandardMaterial color="#2f6474" emissive={palette.skyMid} emissiveIntensity={0.25} roughness={0.2} />
    </mesh>
    {/* the square's lamps, a ring of warm points */}
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return (
        <mesh key={i} position={[1.5 + Math.cos(a) * 3, VALLEY_FLOOR + 1.6, -25 + Math.sin(a) * 2]}>
          <sphereGeometry args={[0.12, 8, 6]} />
          <meshStandardMaterial color={palette.lanternGlow} emissive={palette.lanternGlow} emissiveIntensity={1 + 3 * palette.light.lanterns} />
        </mesh>
      );
    })}
  </group>
);

// Trees on the hillsides and the far ridge, standing on the ground (not floating).
const Woods: React.FC<P> = ({ palette }) => {
  const trees = useMemo(() => {
    const r = mulberry32(61);
    const out: { x: number; z: number; h: number; c: string }[] = [];
    for (let i = 0; out.length < 90 && i < 3000; i++) {
      const x = -40 + r() * 80;
      const z = -58 + r() * 70;
      const d = Math.hypot(x, z);
      if (d < CREST_R + 3) continue; // not on the crest
      if (z < -16 && z > -36 && Math.abs(x) < 16) continue; // not in the village
      if (Math.abs(x) < 3 && z > 2) continue; // not on the path up
      if (noise2(x * 0.15, z * 0.15) < -0.2) continue; // in clumps
      out.push({ x, z, h: 2.4 + r() * 3, c: palette.leaves[Math.floor(r() * palette.leaves.length)] });
    }
    return out;
  }, [palette]);
  return (
    <group>
      {trees.map((t, i) => (
        <mesh key={i} position={[t.x, hillGround(t.x, t.z) + t.h * 0.5, t.z]}>
          <coneGeometry args={[t.h * 0.33, t.h, 6]} />
          <meshStandardMaterial color={i % 3 === 0 ? palette.grassDark : t.c} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
};

// Sky lanterns drifting up from the valley on festival nights (only when it's dark enough to see them).
const SkyLanterns: React.FC<P & { frame: number; fps: number }> = ({ palette, frame, fps }) => {
  const lit = palette.light.lanterns;
  const list = useMemo(() => {
    const r = mulberry32(5);
    return Array.from({ length: 22 }, () => ({ x: -14 + r() * 28, z: -20 - r() * 14, speed: 0.25 + r() * 0.2, phase: r() * 30, drift: r() * 2 - 1 }));
  }, []);
  if (lit < 1) return null;
  const t = frame / fps;
  return (
    <group>
      {list.map((l, i) => {
        const h = ((t * l.speed + l.phase) % 14) + 0.5;
        return (
          <mesh key={i} position={[l.x + Math.sin(t * 0.3 + i) * 0.6 + l.drift * h * 0.3, VALLEY_FLOOR + h, l.z]}>
            <boxGeometry args={[0.28, 0.38, 0.28]} />
            <meshStandardMaterial color="#ffb45c" emissive="#ff9a3c" emissiveIntensity={2.5 * lit} transparent opacity={Math.min(1, (14.5 - h) / 3)} />
          </mesh>
        );
      })}
    </group>
  );
};

const meadowArea: MeadowArea = { x0: -12, x1: 12, z0: -8, z1: 12 };
const keepOut = (x: number, z: number) =>
  Math.hypot(x - OAK[0], z - OAK[1]) < 0.7 || (Math.abs(x - BENCH.at[0]) < 0.9 && Math.abs(z - BENCH.at[1]) < 0.4) || (Math.abs(x - 0.6) < 0.6 && z > 1.5);
const pathDistance = (x: number, z: number) => (z > 1.2 ? Math.abs(x - 0.7 - Math.sin(z * 0.3) * 0.4) : 99);

export const HillSet: React.FC<SetProps> = ({ palette, frame, fps }) => {
  const oakY = hillGround(OAK[0], OAK[1]);
  const top = (at: [number, number], h: number): Vec3 => [at[0], hillGround(at[0], at[1]) + h, at[1]];
  return (
    <>
      <Ground palette={palette} height={hillGround} pathDistance={pathDistance} />
      <Village palette={palette} />
      <Woods palette={palette} />
      <SkyLanterns palette={palette} frame={frame} fps={fps} />
      <Tree palette={palette} position={[OAK[0], oakY, OAK[1]]} frame={frame} fps={fps} seed={42} scale={1.45} />
      {POSTS.map((p, i) => (
        <Post key={i} at={p} height={2.6} />
      ))}
      <LanternString palette={palette} from={[OAK[0] - 0.5, oakY + 3.3, OAK[1]]} to={top(POSTS[0], 2.55)} count={9} frame={frame} fps={fps} seed={1} />
      <LanternString palette={palette} from={top(POSTS[0], 2.55)} to={top(POSTS[1], 2.55)} count={7} frame={frame} fps={fps} seed={2} />
      <LanternString palette={palette} from={top(POSTS[1], 2.55)} to={top(POSTS[2], 2.55)} count={8} frame={frame} fps={fps} seed={3} />
      <LanternString palette={palette} from={top(POSTS[2], 2.55)} to={[OAK[0] + 0.3, oakY + 3.1, OAK[1] + 0.4]} count={5} frame={frame} fps={fps} seed={4} />
      {/* the bench, facing the view */}
      <group position={[BENCH.at[0], hillGround(BENCH.at[0], BENCH.at[1]), BENCH.at[1]]} rotation={[0, BENCH.heading + Math.PI, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 0.06, 0.4]} />
          <meshStandardMaterial color="#8a6446" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.75, 0.18]} castShadow>
          <boxGeometry args={[1.4, 0.3, 0.05]} />
          <meshStandardMaterial color="#8a6446" roughness={0.9} />
        </mesh>
        {[-0.6, 0.6].map((x) => (
          <mesh key={x} position={[x, 0.22, 0]} castShadow>
            <boxGeometry args={[0.07, 0.45, 0.36]} />
            <meshStandardMaterial color="#4e3a2a" />
          </mesh>
        ))}
      </group>
      <Meadow palette={palette} frame={frame} fps={fps} area={meadowArea} keepOut={keepOut} height={hillGround} tuftCount={2200} flowerCount={200} />
      <Motes palette={palette} frame={frame} fps={fps} center={[0, 1, -1]} spread={[7, 3, 6]} />
    </>
  );
};
