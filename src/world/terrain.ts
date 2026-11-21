import { noise2, smoothstep } from "../lib/math";

// Height of the terrain at (x, z). Flat around the village core, rolling
// hills further out so the fog has silhouettes to swallow.
export const groundHeight = (x: number, z: number) => {
  const d = Math.hypot(x, z + 4);
  const far = smoothstep(9, 40, d);
  return noise2(x, z) * 0.12 + far * (noise2(x * 0.35, z * 0.35) * 2.4 + 1.2);
};
