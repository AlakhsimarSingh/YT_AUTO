import { useMemo } from "react";
import { mulberry32, wobble } from "../lib/math";
import type { Palette } from "../lib/palette";
import type { Vec3 } from "./layout";

// A weeping willow: a leaning trunk forking into a wide, low dome, and from
// its rim long thin curtains of leaves falling almost to the ground, flaring
// out a little and swaying out of step with each other.
const WILLOW_GREENS = ["#b5bf6a", "#9fae58", "#c6cc7a", "#8a9c4c", "#a9b862"];

export const Willow: React.FC<{ palette: Palette; position: Vec3; frame: number; fps: number; seed?: number; scale?: number; lean?: number }> = ({
  palette,
  position,
  frame,
  fps,
  seed = 1,
  scale = 1,
  lean = 0,
}) => {
  const { crown, strands } = useMemo(() => {
    const r = mulberry32(seed * 977 + 13);
    // The dome: flattened clusters around the top of the trunk.
    const crown = Array.from({ length: 9 }, () => {
      const a = r() * Math.PI * 2;
      const d = r() * 1.3;
      return { pos: [Math.cos(a) * d, 3.7 + r() * 0.5 - d * 0.25, Math.sin(a) * d] as Vec3, size: 0.75 + r() * 0.45, c: WILLOW_GREENS[Math.floor(r() * WILLOW_GREENS.length)] };
    });
    // The curtain: strands hanging from the rim of the dome, most of them on the outside.
    const strands = Array.from({ length: 150 }, () => {
      const a = r() * Math.PI * 2;
      const d = 1.0 + Math.sqrt(r()) * 1.1;
      const top = 3.95 - (d - 1) * 0.55 + r() * 0.25;
      const len = top - 0.35 - r() * 0.9;
      return { a, x: Math.cos(a) * d, z: Math.sin(a) * d, top, len, phase: r() * 10, c: WILLOW_GREENS[Math.floor(r() * WILLOW_GREENS.length)], w: 0.045 + r() * 0.04, flare: 0.08 + r() * 0.1 };
    });
    return { crown, strands };
  }, [seed]);
  const t = frame / fps;
  return (
    <group position={position} scale={scale} rotation={[0, 0, lean]}>
      <mesh position={[0, 1.65, 0]} rotation={[0, 0, -lean * 0.8]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.34, 3.3, 7]} />
        <meshStandardMaterial color={palette.bark} roughness={1} flatShading />
      </mesh>
      {/* two big limbs forking out */}
      {[0.6, -0.7].map((tilt, i) => (
        <mesh key={i} position={[tilt * 0.55, 3.35, i ? 0.25 : -0.2]} rotation={[0, 0, -tilt]} castShadow>
          <cylinderGeometry args={[0.08, 0.13, 1.4, 6]} />
          <meshStandardMaterial color={palette.bark} roughness={1} flatShading />
        </mesh>
      ))}
      {crown.map((c, i) => (
        <mesh key={i} position={c.pos} scale={[1.25, 0.62, 1.25]} castShadow>
          <icosahedronGeometry args={[c.size, 1]} />
          <meshStandardMaterial color={c.c} roughness={1} flatShading />
        </mesh>
      ))}
      {strands.map((s, i) => {
        const sway = wobble(t * 0.45 + s.phase, seed + i) * 0.05 + Math.sin(t * 0.8 + s.phase) * 0.025;
        // Tilt outward from the trunk (the curtain flares), plus the breeze.
        const out = s.flare;
        return (
          <group key={i} position={[s.x, s.top, s.z]} rotation={[Math.sin(s.a) * -out + sway, 0, Math.cos(s.a) * out + sway * 0.5]}>
            <mesh position={[0, -s.len / 2, 0]} castShadow>
              <cylinderGeometry args={[s.w, s.w * 0.35, s.len, 4]} />
              <meshStandardMaterial color={s.c} roughness={1} flatShading />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
