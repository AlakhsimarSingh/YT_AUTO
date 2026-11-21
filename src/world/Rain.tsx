import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mulberry32 } from "../lib/math";
import type { Vec3 } from "./layout";

const COUNT = 2600;
const DEFAULT_BOX: Vec3 = [16, 9, 16];

// Rain streaks in a box that follows the camera, so every shot has rain in
// front of and behind the subject. Each drop's height is a closed-form
// function of time: deterministic, frame-exact. Indoors, pass a fixed `box`
// outside the window instead (centred on `around`).
// `base`: the box's floor, for rain high above the ground (an aerial shot).
export const Rain: React.FC<{ frame: number; fps: number; around: Vec3; amount: number; box?: Vec3; base?: number }> = ({
  frame,
  fps,
  around,
  amount,
  box: BOX = DEFAULT_BOX,
  base = 0,
}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => {
    const r = mulberry32(404);
    return Array.from({ length: COUNT }, () => ({ x: r() * BOX[0], z: r() * BOX[2], y: r() * BOX[1], v: 7 + r() * 3, l: 0.25 + r() * 0.2 }));
  }, [BOX]);
  const n = Math.round(COUNT * amount);
  const t = frame / fps;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Object3D();
    const wind = 0.9;
    for (let i = 0; i < n; i++) {
      const d = drops[i];
      const fall = (d.y + t * d.v) % BOX[1];
      // Wrap within the box around the camera, so drops never pop as it moves.
      const x = around[0] - BOX[0] / 2 + ((((d.x + fall * 0.12 * wind - around[0]) % BOX[0]) + BOX[0]) % BOX[0]);
      const z = around[2] - BOX[2] / 2 + ((((d.z - around[2]) % BOX[2]) + BOX[2]) % BOX[2]);
      m.position.set(x, base + BOX[1] - fall - 0.5, z);
      m.rotation.set(0, 0, 0.12 * wind);
      m.scale.set(1, d.l / 0.3, 1);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }, [t, n, drops, around, BOX, base]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <boxGeometry args={[0.008, 0.3, 0.008]} />
      <meshBasicMaterial color="#dfe8f0" transparent opacity={0.32} depthWrite={false} fog />
    </instancedMesh>
  );
};
