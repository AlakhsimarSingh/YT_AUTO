import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { mira } from "../characters/cast";
import { Character } from "../characters/Character";
import { CameraRig, Stage } from "../engine/Stage";
import { goldenHour as palette } from "../lib/palette";
import { ChimneySmoke, FallingLeaves, Motes } from "../world/Atmosphere";
import { Cottage, chimneyTop } from "../world/Cottage";
import { Environment } from "../world/Environment";
import { Ground } from "../world/Ground";
import { cottage, fences, lantern, tree, trees, type Vec3 } from "../world/layout";
import { PostFX } from "../world/PostFX";
import { Backdrop, Fence, Lantern, Meadow } from "../world/Props";
import { groundHeight } from "../world/terrain";
import { Tree } from "../world/Tree";
import { cameraAt, miraPose } from "./vibeTest.timeline";
import { SERIF } from "../lib/fonts";

const World: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const pose = miraPose(frame, fps);
  const head: Vec3 = [pose.position[0], pose.position[1] + 1.0, pose.position[2]];
  const chim = chimneyTop(cottage.width);

  return (
    <>
      <CameraRig {...cameraAt(frame, fps)} />
      <Environment palette={palette} />

      <Ground palette={palette} />
      <Backdrop palette={palette} />
      <Cottage palette={palette} position={cottage.position} width={cottage.width} depth={cottage.depth} />
      <ChimneySmoke
        palette={palette}
        frame={frame}
        fps={fps}
        origin={[cottage.position[0] + chim[0], cottage.position[1] + chim[1] + 0.1, cottage.position[2] + chim[2]]}
      />
      {trees.map((t, i) => (
        <Tree key={i} palette={palette} position={t.position} frame={frame} fps={fps} seed={t.seed} scale={t.scale} />
      ))}
      <FallingLeaves palette={palette} frame={frame} fps={fps} origin={tree.position} />
      <Lantern palette={palette} position={[lantern.position[0], groundHeight(lantern.position[0], lantern.position[2]), lantern.position[2]]} />
      {fences.map(([from, to], i) => (
        <Fence key={i} palette={palette} from={from} to={to} />
      ))}
      <Meadow palette={palette} frame={frame} fps={fps} />
      <Motes palette={palette} frame={frame} fps={fps} center={[0.5, 0, 1]} spread={[8, 3, 9]} />

      <Character look={mira} pose={pose} />

      <PostFX focusTarget={head} focusRange={2.2} bokehScale={3.2} />
    </>
  );
};

export const VibeTest: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 24], [1, 0], { extrapolateRight: "clamp" });
  const titleIn = interpolate(frame, [250, 275], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1210" }}>
      <Stage>
        <World frame={frame} fps={fps} />
      </Stage>

      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          alignItems: "center",
          paddingTop: 230,
          opacity: titleIn,
          transform: `translateY(${(1 - titleIn) * 18}px)`,
        }}
      >
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 112,
            color: "#fff6e8",
            letterSpacing: 6,
            textShadow: "0 4px 30px rgba(80,30,10,0.55)",
          }}
        >
          Willowmere
        </div>
        <div
          style={{
            marginTop: 14,
            fontFamily: SERIF,
            fontStyle: "italic",
            fontSize: 40,
            color: "#ffe7c8",
            letterSpacing: 3,
            textShadow: "0 2px 18px rgba(80,30,10,0.6)",
          }}
        >
          a cozy village tale
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fadeIn }} />
    </AbsoluteFill>
  );
};
