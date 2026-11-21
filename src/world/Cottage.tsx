import { useMemo } from "react";
import * as THREE from "three";
import type { Palette } from "../lib/palette";
import type { Vec3 } from "./layout";

const WALL_H = 2.0;
const BASE_H = 0.35;
const ROOF_RISE = 1.55;
const OVERHANG = 0.35;

type CottageProps = React.PropsWithChildren<{
  palette: Palette;
  position: Vec3;
  width: number;
  depth: number;
  windowGlow?: number;
  rotationY?: number;
  // Per-building overrides so the village isn't one house copied.
  colors?: Partial<Record<"wall" | "wallShade" | "roof" | "roofDark" | "door" | "timber", string>>;
  windows?: number[]; // x positions of front windows
  doorX?: number;
  sideWindow?: boolean;
}>;

// Front wall z and base height, for placing extras (awnings, signs) as children.
export const COTTAGE_BASE_H = 0.35;
export const COTTAGE_WALL_H = 2.0;

// Chimney top in cottage-local space, used by the smoke emitter.
export const chimneyTop = (width: number): Vec3 => [width * 0.28, BASE_H + WALL_H + ROOF_RISE + 0.35, -0.2];

const Window: React.FC<{ palette: Palette; position: Vec3; rotationY?: number; glow: number }> = ({
  palette,
  position,
  rotationY = 0,
  glow,
}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* frame */}
    <mesh castShadow>
      <boxGeometry args={[0.78, 0.86, 0.08]} />
      <meshStandardMaterial color={palette.timber} roughness={0.9} />
    </mesh>
    {/* glowing pane */}
    <mesh position={[0, 0, 0.045]}>
      <planeGeometry args={[0.62, 0.7]} />
      <meshStandardMaterial
        color={palette.windowGlow}
        emissive={palette.windowGlow}
        emissiveIntensity={glow}
        roughness={0.4}
      />
    </mesh>
    {/* mullions */}
    <mesh position={[0, 0, 0.06]}>
      <boxGeometry args={[0.05, 0.7, 0.03]} />
      <meshStandardMaterial color={palette.timber} />
    </mesh>
    <mesh position={[0, 0, 0.06]}>
      <boxGeometry args={[0.62, 0.05, 0.03]} />
      <meshStandardMaterial color={palette.timber} />
    </mesh>
    {/* sill + flower box */}
    <mesh position={[0, -0.5, 0.12]} castShadow>
      <boxGeometry args={[0.9, 0.16, 0.22]} />
      <meshStandardMaterial color={palette.roofDark} roughness={1} />
    </mesh>
    {[-0.3, -0.15, 0, 0.15, 0.3].map((x, i) => (
      <mesh key={i} position={[x, -0.37, 0.14]} castShadow>
        <icosahedronGeometry args={[0.085, 0]} />
        <meshStandardMaterial color={["#f6d5e0", "#ffd36e", "#e8758a", "#fff1e0", "#f2a65a"][i]} flatShading />
      </mesh>
    ))}
  </group>
);

export const Cottage: React.FC<CottageProps> = ({
  palette: base,
  position,
  width,
  depth,
  windowGlow: glowBase = 3.2,
  rotationY = 0,
  colors,
  windows = [-1.15, 1.15],
  doorX = 0,
  sideWindow = true,
  children,
}) => {
  const palette = { ...base, ...colors } as Palette;
  const windowGlow = glowBase * base.light.windows;
  const gable = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-depth / 2, 0);
    shape.lineTo(depth / 2, 0);
    shape.lineTo(0, ROOF_RISE * (depth / 2) / (depth / 2 + OVERHANG));
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: width - 0.02, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(-(width - 0.02) / 2, BASE_H + WALL_H, 0);
    return g;
  }, [width, depth]);

  const run = depth / 2 + OVERHANG;
  const slope = Math.atan2(ROOF_RISE, run);
  const slabLen = Math.hypot(ROOF_RISE, run) + 0.05;
  const roofY = BASE_H + WALL_H + ROOF_RISE / 2;
  const front = depth / 2;
  const chim = chimneyTop(width);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* stone base */}
      <mesh position={[0, BASE_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width + 0.2, BASE_H, depth + 0.2]} />
        <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
      </mesh>

      {/* walls */}
      <mesh position={[0, BASE_H + WALL_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, WALL_H, depth]} />
        <meshStandardMaterial color={palette.wall} roughness={0.95} />
      </mesh>
      <mesh geometry={gable} castShadow receiveShadow>
        <meshStandardMaterial color={palette.wallShade} roughness={0.95} />
      </mesh>

      {/* timber frame */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[(sx * width) / 2, BASE_H + WALL_H / 2, (sz * depth) / 2]} castShadow>
            <boxGeometry args={[0.16, WALL_H, 0.16]} />
            <meshStandardMaterial color={palette.timber} roughness={0.9} />
          </mesh>
        )),
      )}
      <mesh position={[0, BASE_H + WALL_H - 0.05, front + 0.04]} castShadow>
        <boxGeometry args={[width + 0.1, 0.14, 0.1]} />
        <meshStandardMaterial color={palette.timber} roughness={0.9} />
      </mesh>
      <mesh position={[0, BASE_H + 0.05, front + 0.04]}>
        <boxGeometry args={[width + 0.1, 0.12, 0.1]} />
        <meshStandardMaterial color={palette.timber} roughness={0.9} />
      </mesh>

      {/* roof */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[0, roofY, (side * run) / 2]}
          rotation={[side * slope, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[width + 0.7, 0.16, slabLen]} />
          <meshStandardMaterial color={side > 0 ? palette.roof : palette.roofDark} roughness={0.85} flatShading />
        </mesh>
      ))}
      <mesh position={[0, BASE_H + WALL_H + ROOF_RISE + 0.02, 0]} rotation={[Math.PI / 4, 0, 0]} castShadow>
        <boxGeometry args={[width + 0.72, 0.16, 0.16]} />
        <meshStandardMaterial color={palette.roofDark} roughness={0.85} />
      </mesh>

      {/* chimney */}
      <mesh position={[chim[0], chim[1] - 0.75, chim[2]]} castShadow>
        <boxGeometry args={[0.5, 1.4, 0.5]} />
        <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
      </mesh>
      <mesh position={[chim[0], chim[1] - 0.02, chim[2]]} castShadow>
        <boxGeometry args={[0.62, 0.1, 0.62]} />
        <meshStandardMaterial color={palette.stone} roughness={1} />
      </mesh>

      {/* door + step */}
      <group position={[doorX, BASE_H, front + 0.03]}>
        <mesh position={[0, 0.72, 0]} castShadow>
          <boxGeometry args={[0.8, 1.44, 0.08]} />
          <meshStandardMaterial color={palette.door} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.72, -0.01]}>
          <boxGeometry args={[0.98, 1.56, 0.06]} />
          <meshStandardMaterial color={palette.timber} roughness={0.9} />
        </mesh>
        <mesh position={[0.26, 0.68, 0.06]}>
          <sphereGeometry args={[0.04, 10, 8]} />
          <meshStandardMaterial color="#d9b25f" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* small round window in the door */}
        <mesh position={[0, 1.12, 0.05]}>
          <circleGeometry args={[0.13, 20]} />
          <meshStandardMaterial
            color={palette.windowGlow}
            emissive={palette.windowGlow}
            emissiveIntensity={windowGlow * 0.3}
          />
        </mesh>
        <mesh position={[0, -BASE_H + 0.08, 0.35]} castShadow receiveShadow>
          <boxGeometry args={[1.2, 0.16, 0.6]} />
          <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
        </mesh>
      </group>

      {/* windows */}
      {windows.map((x) => (
        <Window key={x} palette={palette} position={[x, BASE_H + 1.15, front + 0.05]} glow={windowGlow} />
      ))}
      {sideWindow && (
        <Window palette={palette} position={[width / 2 + 0.05, BASE_H + 1.15, 0.2]} rotationY={Math.PI / 2} glow={windowGlow} />
      )}

      {/* warm spill from the windows onto the yard */}
      <pointLight position={[0, BASE_H + 1.1, front + 0.9]} color={palette.windowGlow} intensity={2.2 * base.light.windows} distance={5} decay={2} />
      {children}
    </group>
  );
};
