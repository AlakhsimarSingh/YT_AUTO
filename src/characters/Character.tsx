import * as THREE from "three";
import { heldBy, poseArms, shoulderOf } from "./body";
import type { ArmRot } from "./gestures";
import { Carry } from "./parts/Carry";
import { Face } from "./parts/Face";
import { Hair, HeadAccessories, Hat } from "./parts/Hair";
import { Outfit } from "./parts/Outfit";
import { HEAD_CY, HEAD_R, M, shade } from "./parts/prims";
import type { CharacterLook, CharacterPose } from "./types";

const HAND = new THREE.Vector3(0, -0.25, 0);
const RIGID = new Set(["mallet"]);

// Height of the hand above the feet, so a held cane always reaches the ground.
const handHeight = (shoulder: THREE.Vector3, a: ArmRot, side: number, tilt: number, pivotY: number) => {
  const hand = HAND.clone().applyEuler(new THREE.Euler(a.x, a.y, a.out * side)).add(shoulder);
  hand.y -= pivotY;
  hand.applyEuler(new THREE.Euler(tilt, 0, 0));
  return hand.y + pivotY;
};

const Leg: React.FC<{ look: CharacterLook; h: number }> = ({ look, h }) => {
  const shorts = look.bottom.type === "shorts";
  const legColor = look.legs ?? (shorts ? look.skin : look.bottom.color);
  const boot = look.boots.color;
  return (
    <>
      <M position={[0, -0.12 * h, 0]} color={legColor}>
        <capsuleGeometry args={[0.055, 0.14 * h, 4, 8]} />
      </M>
      {shorts && (
        <>
          <M position={[0, -0.035 * h, 0]} color={look.bottom.color}>
            <cylinderGeometry args={[0.068, 0.075, 0.09 * h, 10]} />
          </M>
          <M position={[0, -0.08 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color={shade(look.bottom.color, 0.85)}>
            <torusGeometry args={[0.075, 0.012, 5, 14]} />
          </M>
        </>
      )}
      {look.scrapedKnees && (
        <group position={[0, -0.145 * h, 0.054]}>
          <M rotation={[0, 0, 0.5]} color="#e9cc9c">
            <boxGeometry args={[0.05, 0.022, 0.006]} />
          </M>
          <mesh position={[0.018, -0.02, 0.0]}>
            <circleGeometry args={[0.009, 8]} />
            <meshBasicMaterial color="#c0503e" transparent opacity={0.7} depthWrite={false} />
          </mesh>
        </group>
      )}
      {look.socks && (
        <>
          <M position={[0, -0.215 * h, 0]} color={look.socks}>
            <cylinderGeometry args={[0.058, 0.058, 0.05 * h, 10]} />
          </M>
          <M position={[0, -0.2 * h, 0]} color={shade(look.socks, 0.7)}>
            <cylinderGeometry args={[0.06, 0.06, 0.01, 10]} />
          </M>
        </>
      )}
      {look.boots.tall && (
        <>
          <M position={[0, -0.19 * h, 0]} color={boot}>
            <cylinderGeometry args={[0.068, 0.062, 0.12 * h, 10]} />
          </M>
          <M position={[0, -0.125 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color={shade(boot, 1.2)}>
            <torusGeometry args={[0.068, 0.016, 5, 14]} />
          </M>
        </>
      )}
      <M position={[0, -0.25 * h - 0.005, 0.03]} scale={[1, 0.75, 1.35]} color={boot} rough={0.6}>
        <sphereGeometry args={[0.068, 12, 8]} />
      </M>
      <M position={[0, -0.25 * h - 0.042, 0.03]} scale={[1, 1, 1.35]} color={shade(boot, 0.55)}>
        <cylinderGeometry args={[0.07, 0.07, 0.016, 12]} />
      </M>
    </>
  );
};

// A wristwatch, small enough that you'd only notice it if you were looking:
// a strap round the wrist and a face on the outside, the hands at its time.
const Wristwatch: React.FC<{ strap: string; face: string; time: [number, number]; side: 1 | -1 }> = ({ strap, face, time, side }) => {
  const [h, m] = time;
  // Angles from twelve o'clock (toward the elbow), clockwise as seen on the face.
  const hand = (turns: number, len: number, width: number) => (
    <mesh position={[0, Math.cos(turns * Math.PI * 2) * len * 0.5, -Math.sin(turns * Math.PI * 2) * len * 0.5 * side]} rotation={[-turns * Math.PI * 2 * side, 0, 0]}>
      <boxGeometry args={[0.001, len, width]} />
      <meshStandardMaterial color="#1c1a18" />
    </mesh>
  );
  return (
    <group position={[0, -0.2, 0]}>
      <M rotation={[Math.PI / 2, 0, 0]} color={strap} rough={0.6}>
        <torusGeometry args={[0.043, 0.008, 5, 16]} />
      </M>
      <group position={[side * 0.047, 0, 0]}>
        <M rotation={[0, 0, Math.PI / 2]} color="#b8a070" metal={0.6} rough={0.35}>
          <cylinderGeometry args={[0.019, 0.019, 0.006, 16]} />
        </M>
        <group position={[side * 0.0035, 0, 0]}>
          <M rotation={[0, 0, Math.PI / 2]} color={face} rough={0.5}>
            <cylinderGeometry args={[0.016, 0.016, 0.001, 16]} />
          </M>
          <group position={[side * 0.001, 0, 0]}>
            {hand((h % 12) / 12 + m / 720, 0.018, 0.0028)}
            {hand(m / 60, 0.026, 0.002)}
          </group>
        </group>
      </group>
    </group>
  );
};

const Arm: React.FC<{ look: CharacterLook; side: 1 | -1 }> = ({ look, side }) => {
  const watch = side === 1 ? look.accessories?.find((a) => a.type === "wristwatch") : undefined;
  const sleeve = look.coat?.color ?? look.top;
  const rolled = look.sleeves === "rolled";
  return (
    <>
      {rolled ? (
        <>
          <M position={[0, -0.07, 0]} color={sleeve}>
            <capsuleGeometry args={[0.046, 0.06, 4, 8]} />
          </M>
          <M position={[0, -0.125, 0]} rotation={[Math.PI / 2, 0, 0]} color={shade(sleeve, 1.1)}>
            <torusGeometry args={[0.044, 0.016, 5, 12]} />
          </M>
          <M position={[0, -0.17, 0]} color={look.skin}>
            <capsuleGeometry args={[0.037, 0.07, 4, 8]} />
          </M>
        </>
      ) : (
        <>
          <M position={[0, -0.12, 0]} color={sleeve}>
            <capsuleGeometry args={[0.045, 0.14, 4, 8]} />
          </M>
          <M position={[0, -0.208, 0]} rotation={[Math.PI / 2, 0, 0]} color={shade(sleeve, look.topStyle === "knit" ? 0.82 : 0.9)}>
            <torusGeometry args={[0.04, 0.013, 5, 12]} />
          </M>
        </>
      )}
      <M position={[0, -0.25, 0]} color={look.skin}>
        <sphereGeometry args={[0.048, 10, 8]} />
      </M>
      {watch && watch.type === "wristwatch" && <Wristwatch strap={watch.strap} face={watch.face} time={watch.time} side={side} />}
      {/* thumb */}
      <M position={[0, -0.24, 0.035]} color={look.skin}>
        <sphereGeometry args={[0.018, 8, 6]} />
      </M>
    </>
  );
};

// Chibi character built entirely from primitives. One component renders the
// whole cast; looks differ by data (CharacterLook), motion by CharacterPose.
export const Character: React.FC<{ look: CharacterLook; pose: CharacterPose }> = ({ look, pose }) => {
  const { height: h, width: w, head: headScale } = look.build;
  const { walkPhase: p, walk } = pose;

  const legSwing = Math.sin(p) * 0.65 * walk;
  const bob = Math.abs(Math.sin(p)) * 0.035 * walk;
  const sway = Math.sin(p) * 0.045 * walk;
  const breathe = 1 + Math.sin(pose.time * 2.1) * 0.012 * (1 - walk);

  // Arms are pushed clear of the body (belly, coat, skirt, carried items).
  const arms = poseArms(look, pose);
  const { shoulderY, tilt } = arms;
  const arm = (side: 1 | -1): ArmRot => (side === -1 ? arms.R : arms.L);
  const held = heldBy(look, pose);
  const carrySide = held ? (held.hand === "R" ? -1 : 1) : 0;
  const pouring = pose.gesture.name === "water" ? pose.gesture.weight : 0;

  return (
    <group position={pose.position} rotation={[0, pose.heading, 0]}>
      <group position={[0, bob, 0]} rotation={[0, 0, sway]}>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.075 * w, 0.3 * h, 0]} rotation={[side * legSwing - (pose.sit ?? 0) * 1.45, 0, 0]}>
            <Leg look={look} h={h} />
          </group>
        ))}

        {/* lower body */}
        {look.bottom.type === "skirt" ? (
          <>
            <M position={[0, 0.39 * h, 0]} color={look.bottom.color}>
              <cylinderGeometry args={[0.2 * w, 0.27 * w, 0.2 * h, 18]} />
            </M>
            {look.bottom.trim && (
              <M position={[0, 0.3 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color={look.bottom.trim}>
                <torusGeometry args={[0.262 * w, 0.013, 5, 28]} />
              </M>
            )}
          </>
        ) : (
          <>
            <M position={[0, 0.36 * h, 0]} color={look.bottom.color}>
              <cylinderGeometry args={[0.19 * w, 0.2 * w, 0.14 * h, 16]} />
            </M>
            {!look.coat && !look.build.belly && (
              <>
                <M position={[0, 0.425 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color="#3a2a1e">
                  <torusGeometry args={[0.192 * w, 0.014, 5, 24]} />
                </M>
                <M position={[0, 0.425 * h, 0.2 * w]} color={look.bottom.type === "shorts" ? "#8a8a8a" : "#c9a64a"} metal={0.6} rough={0.35}>
                  <boxGeometry args={[0.04, 0.03, 0.01]} />
                </M>
              </>
            )}
          </>
        )}

        {/* upper body pivots at the hips for hunch / lean */}
        <group position={[0, 0.3 * h, 0]} rotation={[tilt, 0, 0]}>
          <group position={[0, -0.3 * h, 0]}>
            <group scale={[1, breathe, 1]}>
              <Outfit look={look} h={h} w={w} sway={sway} />
            </group>

            {([-1, 1] as const).map((side) => {
              const a = arm(side);
              const shoulder = shoulderOf(look, side, shoulderY);
              return (
                <group key={side} position={shoulder.toArray()} rotation={[a.x, a.y, a.out * side]}>
                  <Arm look={look} side={side} />
                  {held && carrySide === side && (
                    // Tools (a mallet) move with the hand; everything else hangs upright.
                    <group position={HAND.toArray()} rotation={RIGID.has(held.item) ? [0, 0, 0] : [-(a.x + tilt), -a.y, -a.out * side, "ZYX"]}>
                      <Carry item={held.item} side={side} reach={handHeight(shoulder, a, side, tilt, 0.3 * h)} pour={pouring} time={pose.time} screen={pose.screen} />
                    </group>
                  )}
                </group>
              );
            })}

            {/* head */}
            <group position={[0, 0.76 * h, 0]} rotation={[-pose.headPitch, pose.headYaw, pose.headRoll, "YXZ"]}>
              <group scale={headScale}>
                <M position={[0, HEAD_CY, 0]} color={look.skin} rough={0.75}>
                  <sphereGeometry args={[HEAD_R, 32, 24]} />
                </M>
                {look.beard && (
                  <>
                    <M position={[0, 0.04, 0.11]} scale={[1.0, 0.7, 0.8]} color={look.beard} rough={0.9}>
                      <sphereGeometry args={[0.2, 18, 14]} />
                    </M>
                    {[-1, 0, 1].map((s) => (
                      <M key={s} position={[s * 0.09, -0.07 + Math.abs(s) * 0.03, 0.16 - Math.abs(s) * 0.03]} color={shade(look.beard!, 0.95)} rough={0.9}>
                        <sphereGeometry args={[0.07, 10, 8]} />
                      </M>
                    ))}
                  </>
                )}
                <Hair look={look} />
                {look.hat && <Hat hat={look.hat} />}
                <HeadAccessories look={look} />
                {pose.phoneAtEar && (
                  // At the ear; the left hand holds it from below (PHONE_CALL).
                  <M position={[0.265, 0.18, 0.03]} rotation={[0.15, 0, -0.35]} color="#2a2c30" rough={0.35} metal={0.3}>
                    <boxGeometry args={[0.022, 0.2, 0.1]} />
                  </M>
                )}
                <Face look={look} pose={pose} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
