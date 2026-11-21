import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { cast } from "../characters/cast";
import { Character } from "../characters/Character";
import { CameraRig, Stage } from "../engine/Stage";
import { wobble } from "../lib/math";
import { goldenHour as palette } from "../lib/palette";
import { Cottage } from "../world/Cottage";
import { Environment } from "../world/Environment";
import { Ground } from "../world/Ground";
import { cottage } from "../world/layout";
import { PostFX } from "../world/PostFX";
import { Backdrop } from "../world/Props";
import { lineup, lineupPose, LINEUP_Z } from "./castLineup.timeline";
import { SERIF } from "../lib/fonts";

// Review sheet: the whole cast side by side, each mid-gesture.
export const CastLineup: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1210" }}>
      <Stage>
        <CameraRig pos={[wobble(t * 0.4, 1) * 0.05, 1.35, 10.2]} look={[0, 0.85, 0]} fov={30} />
        <Environment palette={palette} />
        <Ground palette={palette} />
        <Backdrop palette={palette} />
        <Cottage palette={palette} position={cottage.position} width={cottage.width} depth={cottage.depth} />
        {lineup.map(({ id }, i) => (
          <Character key={id} look={cast[id]} pose={lineupPose(i, frame, fps)} />
        ))}
        <PostFX focusTarget={[0, 1, LINEUP_Z]} focusRange={6} bokehScale={2} />
      </Stage>
      <AbsoluteFill style={{ justifyContent: "flex-end", paddingBottom: 46 }}>
        <div style={{ display: "flex", justifyContent: "center", gap: 0 }}>
          {lineup.map(({ id }) => (
            <div
              key={id}
              style={{
                width: 336,
                textAlign: "center",
                fontFamily: SERIF,
                fontSize: 30,
                color: "#fff6e8",
                textShadow: "0 2px 12px rgba(60,20,5,0.8)",
              }}
            >
              {cast[id].name}
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
