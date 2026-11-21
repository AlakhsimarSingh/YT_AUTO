import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { cast } from "../characters/cast";
import { Character } from "../characters/Character";
import { restPose } from "../characters/expressions";
import { CameraRig, Stage } from "../engine/Stage";
import { palettes, type TimeOfDay } from "../lib/palette";
import { Environment } from "../world/Environment";
import { square } from "../world/locations/square";
import { SquareSet } from "../world/locations/SquareSet";
import { PostFX } from "../world/PostFX";
import { Rain } from "../world/Rain";
import { SERIF } from "../lib/fonts";

const TIMES: TimeOfDay[] = ["golden", "blue", "night", "rain"];
const W = 540;
const H = 960;

// Review sheet: the square at every time of day, same camera.
export const LookBook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cam = square.cameras.establishing;
  return (
    <AbsoluteFill style={{ backgroundColor: "#111", flexDirection: "row", flexWrap: "wrap" }}>
      {TIMES.map((time) => {
        const p = palettes[time];
        return (
          <div key={time} style={{ width: W, height: H, position: "relative" }}>
            <Stage width={W} height={H}>
              <CameraRig pos={cam.pos} look={cam.look} fov={cam.fov} />
              <Environment palette={p} />
              <SquareSet palette={p} frame={frame} fps={fps} />
              <Character look={cast.june} pose={restPose({ position: [2.6, 0, -3.3] })} />
              <Character look={cast.mira} pose={restPose({ position: [1.4, 0, -1.6], heading: 2.6 })} />
              {p.light.rain > 0 && <Rain frame={frame} fps={fps} around={cam.pos} amount={p.light.rain} />}
              <PostFX focusTarget={cam.look} focusRange={8} bokehScale={1.6} saturation={p.grade.saturation} contrast={p.grade.contrast} bloom={p.grade.bloom} vignette={p.grade.vignette} />
            </Stage>
            <div style={{ position: "absolute", top: 16, width: "100%", textAlign: "center", fontFamily: SERIF, fontSize: 34, color: "#fff6e8", textShadow: "0 2px 10px #000" }}>
              {time}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
