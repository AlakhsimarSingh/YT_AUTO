import { useMemo } from "react";
import * as THREE from "three";

type SkyProps = {
  top: string;
  mid: string;
  horizon: string;
  sun: string;
  sunDirection: [number, number, number];
  stars?: number; // 0..1
};

// Gradient dome with a soft sun glow. Rendered behind everything and
// ignores fog so the horizon stays luminous.
export const Sky: React.FC<SkyProps> = ({ top, mid, horizon, sun, sunDirection, stars = 0 }) => {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new THREE.Color(top) },
          uMid: { value: new THREE.Color(mid) },
          uHorizon: { value: new THREE.Color(horizon) },
          uSun: { value: new THREE.Color(sun) },
          uSunDir: { value: new THREE.Vector3(...sunDirection).normalize() },
          uStars: { value: stars },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uMid;
          uniform vec3 uHorizon;
          uniform vec3 uSun;
          uniform vec3 uSunDir;
          uniform float uStars;
          varying vec3 vDir;
          float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
          void main() {
            float h = clamp(vDir.y, -0.2, 1.0);
            vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
            col = mix(col, uTop, smoothstep(0.15, 0.75, h));
            float s = max(dot(normalize(vDir), uSunDir), 0.0);
            col += uSun * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.9 + pow(s, 900.0) * 2.5);
            // Stars: sparse, only well above the horizon.
            vec3 cell = floor(normalize(vDir) * 260.0);
            float star = step(0.9975, hash(cell)) * smoothstep(0.08, 0.35, h);
            col += vec3(star * uStars * (0.6 + 0.4 * hash(cell + 3.1)));
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    [top, mid, horizon, sun, sunDirection, stars],
  );

  return (
    <mesh material={material} renderOrder={-1}>
      <sphereGeometry args={[300, 48, 24]} />
    </mesh>
  );
};
