import { AbsoluteFill } from "remotion";
import { cast, type CastId } from "../characters/cast";
import { Character } from "../characters/Character";
import { emotions, restPose, type Emotion } from "../characters/expressions";
import { CameraRig, Stage } from "../engine/Stage";
import { SERIF } from "../lib/fonts";

const sheet: { id: CastId; emotion: Emotion; yaw: number }[] = [
  { id: "mira", emotion: "happy", yaw: 0.25 },
  { id: "tobin", emotion: "suspicious", yaw: -0.2 },
  { id: "june", emotion: "joyful", yaw: 0.2 },
  { id: "rowan", emotion: "neutral", yaw: -0.25 },
  { id: "pip", emotion: "happy", yaw: 0.2 },
  { id: "mayor", emotion: "worried", yaw: -0.2 },
];
const CELL = 640;

// Review sheet: three-quarter portraits, close enough to read the details.
export const CastPortraits: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#f3e6d4", flexDirection: "row", flexWrap: "wrap" }}>
    {sheet.map(({ id, emotion, yaw }) => {
      const look = cast[id];
      return (
        <div key={id} style={{ width: CELL, height: CELL, position: "relative" }}>
          <Stage width={CELL} height={CELL}>
            <color attach="background" args={["#f6dcc0"]} />
            <CameraRig pos={[yaw * 3.8, 0.95, 3.4]} look={[0, 0.6, 0]} fov={30} />
            <hemisphereLight args={["#fff1e0", "#b98a6a", 1.3]} />
            <directionalLight position={[2, 3, 4]} intensity={2.2} color="#ffe2c0" />
            <directionalLight position={[-3, 2, -2]} intensity={1.2} color="#ffc48a" />
            <Character look={look} pose={restPose({ face: emotions[emotion], headYaw: yaw * 0.4 })} />
          </Stage>
          <div
            style={{
              position: "absolute",
              bottom: 10,
              width: "100%",
              textAlign: "center",
              fontFamily: SERIF,
              fontSize: 30,
              letterSpacing: 1,
              color: "#5a3a2a",
            }}
          >
            {look.name}
          </div>
        </div>
      );
    })}
  </AbsoluteFill>
);
