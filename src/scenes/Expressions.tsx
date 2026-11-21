import { AbsoluteFill } from "remotion";
import { mira } from "../characters/cast";
import { Character } from "../characters/Character";
import { emotions, restPose, type Emotion } from "../characters/expressions";
import { CameraRig, Stage } from "../engine/Stage";
import { SERIF } from "../lib/fonts";

const sheet = Object.keys(emotions) as Emotion[];
const CELL = 360;

// Review sheet: Mira's face in every emotion preset.
export const Expressions: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#f3e6d4", flexDirection: "row", flexWrap: "wrap" }}>
    {sheet.map((emotion) => (
      <div key={emotion} style={{ width: CELL, height: CELL, position: "relative" }}>
        <Stage width={CELL} height={CELL}>
          <color attach="background" args={["#f6dcc0"]} />
          <CameraRig pos={[0.35, 1.08, 1.75]} look={[0, 1.0, 0]} fov={28} />
          <hemisphereLight args={["#fff1e0", "#b98a6a", 1.3]} />
          <directionalLight position={[2, 3, 4]} intensity={2.2} color="#ffe2c0" />
          <directionalLight position={[-3, 2, -2]} intensity={1.2} color="#ffc48a" />
          <Character look={mira} pose={restPose({ face: emotions[emotion], headYaw: 0.15 })} />
        </Stage>
        <div
          style={{
            position: "absolute",
            top: 12,
            width: "100%",
            textAlign: "center",
            fontFamily: SERIF,
            fontSize: 26,
            letterSpacing: 1,
            color: "#5a3a2a",
          }}
        >
          {emotion}
        </div>
      </div>
    ))}
  </AbsoluteFill>
);
