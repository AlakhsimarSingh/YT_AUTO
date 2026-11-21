import type { Palette } from "../lib/palette";
import { Sky } from "./Sky";

// Sky, fog and the full lighting rig for a time of day. Scenes drop this in
// once; swapping the palette re-lights everything.
export const Environment: React.FC<{ palette: Palette; fogNear?: number; fogFar?: number; shadowExtent?: number }> = ({
  palette,
  fogNear,
  fogFar,
  shadowExtent = 16,
}) => {
  const l = palette.light;
  return (
    <>
      <fog attach="fog" args={[palette.fog, fogNear ?? l.fogNear, fogFar ?? l.fogFar]} />
      <Sky top={palette.skyTop} mid={palette.skyMid} horizon={palette.skyHorizon} sun={palette.sun} sunDirection={l.sunDir} stars={l.stars} />

      <hemisphereLight args={[palette.skyFill, palette.groundFill, l.hemi]} />
      <ambientLight intensity={l.ambient} color="#ffe2c4" />
      <directionalLight
        position={l.sunDir}
        intensity={l.sun}
        color={palette.sunLight}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-camera-near={1}
        shadow-camera-far={60}
      />
      {/* soft front fill so faces don't go muddy in the backlight */}
      <directionalLight position={[4, 3, 10]} intensity={l.fill} color="#ffd9b8" />
    </>
  );
};

// Kept for scenes that place things relative to the golden-hour sun.
export const SUN_DIR: [number, number, number] = [-14, 6.5, -10];
