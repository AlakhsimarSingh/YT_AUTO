import * as THREE from "three";
import type { Vec3 } from "../../world/layout";

export type Rot = [number, number, number, THREE.EulerOrder];
export type Frame = { position: Vec3; rotation: Rot };

// ---------------------------------------------------------------------------
// Head geometry. Face features are placed with onFace(), which projects them
// onto the head sphere and orients them along the surface normal, so they
// can never float off the face or sink into it, whatever the head size.
// ---------------------------------------------------------------------------
export const HEAD_R = 0.27;
export const HEAD_CY = 0.25;

const frameFromNormal = (p: Vec3, n: THREE.Vector3, standOff: number): Frame => ({
  position: [p[0] + n.x * standOff, p[1] + n.y * standOff, p[2] + n.z * standOff],
  rotation: [-Math.asin(n.y), Math.atan2(n.x, n.z), 0, "YXZ"],
});

export const onFace = (x: number, y: number, standOff = 0): Frame => {
  const dy = y - HEAD_CY;
  const z = Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - dy * dy));
  return frameFromNormal([x, y, z], new THREE.Vector3(x, dy, z).normalize(), standOff);
};

// A tapered body part (torso, coat, skirt): a cone section around the y axis.
export type Cone = { rBottom: number; rTop: number; yBottom: number; yTop: number };

// Same idea as onFace for clothing: buttons, patches and specks are placed
// on the cone surface at angle theta (0 = front) and height y.
export const onCone = (c: Cone, theta: number, y: number, standOff = 0): Frame => {
  const t = (y - c.yBottom) / (c.yTop - c.yBottom);
  const r = c.rBottom + (c.rTop - c.rBottom) * t;
  const slope = (c.rBottom - c.rTop) / (c.yTop - c.yBottom);
  const n = new THREE.Vector3(Math.sin(theta), slope, Math.cos(theta)).normalize();
  return frameFromNormal([r * Math.sin(theta), y, r * Math.cos(theta)], n, standOff);
};

export const shade = (color: string, k: number) => new THREE.Color(color).multiplyScalar(k).getStyle();

export const M: React.FC<
  React.PropsWithChildren<{
    position?: Vec3;
    rotation?: Vec3 | Rot;
    scale?: Vec3 | number;
    color: string;
    rough?: number;
    metal?: number;
    side?: THREE.Side;
    emissive?: string;
    shadow?: boolean;
  }>
> = ({ children, position, rotation, scale, color, rough = 0.85, metal = 0, side, emissive, shadow = true }) => (
  <mesh position={position} rotation={rotation} scale={scale} castShadow={shadow} receiveShadow>
    {children}
    <meshStandardMaterial
      color={color}
      roughness={rough}
      metalness={metal}
      side={side}
      emissive={emissive ?? "#000000"}
      emissiveIntensity={emissive ? 1.4 : 0}
    />
  </mesh>
);

// A horizontal ring hugging a cone at height y (rib bands, hems, belts).
export const Band: React.FC<{ cone: Cone; y: number; tube: number; color: string; out?: number }> = ({
  cone,
  y,
  tube,
  color,
  out = 0,
}) => {
  const t = (y - cone.yBottom) / (cone.yTop - cone.yBottom);
  const r = cone.rBottom + (cone.rTop - cone.rBottom) * t + out;
  return (
    <M position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} color={color}>
      <torusGeometry args={[r, tube, 6, 28]} />
    </M>
  );
};

export const GOLD = "#e2b84a";
