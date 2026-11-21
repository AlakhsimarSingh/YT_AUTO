import { useMemo } from "react";
import { mulberry32, wobble } from "../lib/math";
import type { Palette } from "../lib/palette";
import type { Vec3 } from "./layout";

type TreeProps = {
  palette: Palette;
  position: Vec3;
  frame: number;
  fps: number;
  seed?: number;
  scale?: number;
};

// Autumn tree: tapered trunk plus clustered low-poly canopy that sways
// gently in the breeze.
export const Tree: React.FC<TreeProps> = ({ palette, position, frame, fps, seed = 7, scale = 1 }) => {
  const clusters = useMemo(() => {
    const rand = mulberry32(seed);
    return Array.from({ length: 11 }, () => {
      const a = rand() * Math.PI * 2;
      const r = 0.4 + rand() * 1.0;
      return {
        pos: [Math.cos(a) * r, 3.1 + rand() * 1.5, Math.sin(a) * r] as Vec3,
        size: 0.75 + rand() * 0.55,
        color: palette.leaves[Math.floor(rand() * 3)],
        phase: rand() * 10,
      };
    });
  }, [palette, seed]);

  const t = frame / fps;
  const sway = wobble(t * 0.6, seed) * 0.025;

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.3, 2.8, 7]} />
        <meshStandardMaterial color={palette.bark} roughness={1} flatShading />
      </mesh>
      <mesh position={[0.45, 2.6, 0.1]} rotation={[0, 0, -0.9]} castShadow>
        <cylinderGeometry args={[0.06, 0.1, 1.1, 5]} />
        <meshStandardMaterial color={palette.bark} roughness={1} flatShading />
      </mesh>
      <mesh position={[-0.4, 2.8, -0.15]} rotation={[0.2, 0, 0.8]} castShadow>
        <cylinderGeometry args={[0.05, 0.09, 1.0, 5]} />
        <meshStandardMaterial color={palette.bark} roughness={1} flatShading />
      </mesh>

      <group rotation={[sway * 0.6, 0, sway]}>
        {clusters.map((c, i) => (
          <mesh
            key={i}
            position={[c.pos[0] + wobble(t * 0.9, c.phase) * 0.03, c.pos[1], c.pos[2]]}
            castShadow
            receiveShadow
          >
            <icosahedronGeometry args={[c.size, 1]} />
            <meshStandardMaterial color={c.color} roughness={0.9} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  );
};
