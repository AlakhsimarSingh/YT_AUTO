import { useMemo } from "react";
import * as THREE from "three";
import { noise2, smoothstep } from "../lib/math";
import type { Palette } from "../lib/palette";
import { distanceToPath } from "./layout";
import { groundHeight } from "./terrain";

export { groundHeight };

// Terrain mesh. `height` and `pathDistance` default to the vibe-test corner;
// other locations pass their own (see world/locations).
export const Ground: React.FC<{
  palette: Palette;
  height?: (x: number, z: number) => number;
  pathDistance?: (x: number, z: number) => number;
}> = ({ palette, height = groundHeight, pathDistance = distanceToPath }) => {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(160, 160, 220, 220);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const grass = new THREE.Color(palette.grass);
    const grassDark = new THREE.Color(palette.grassDark);
    const grassLight = new THREE.Color(palette.grassLight);
    const path = new THREE.Color(palette.path);
    const pathDark = new THREE.Color(palette.pathDark);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const pd = pathDistance(x, z);
      const onPath = 1 - smoothstep(0.45, 0.85, pd);
      // Path is slightly sunken so grass edges overlap it.
      pos.setY(i, height(x, z) - onPath * 0.04);

      const n = noise2(x * 1.7, z * 1.7);
      c.copy(grass).lerp(n > 0 ? grassLight : grassDark, Math.abs(n) * 0.55);
      const pathCol = path.clone().lerp(pathDark, (noise2(x * 4, z * 4) + 1) * 0.3);
      c.lerp(pathCol, onPath);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [palette, height, pathDistance]);

  return (
    <mesh geometry={geometry} receiveShadow>
      {/* Rain makes the ground darker and glossy. */}
      <meshStandardMaterial vertexColors roughness={1 - palette.light.rain * 0.5} metalness={palette.light.rain * 0.15} />
    </mesh>
  );
};
