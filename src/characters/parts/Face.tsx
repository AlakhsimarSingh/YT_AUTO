import * as THREE from "three";
import { clamp } from "../../lib/math";
import type { CharacterLook, CharacterPose } from "../types";
import { HEAD_CY, HEAD_R, M, onFace, shade } from "./prims";

const MOUTH = "#6b2f2a";
const BROW_SIZE = { thin: [0.008, 0.05], normal: [0.011, 0.05], bushy: [0.02, 0.065] } as const;
const FRECKLES: [number, number][] = [
  [0.12, 0.195],
  [0.145, 0.18],
  [0.17, 0.198],
  [0.155, 0.212],
];

export const Face: React.FC<{ look: CharacterLook; pose: CharacterPose }> = ({ look, pose }) => {
  const f = pose.face;
  const d = look.face ?? {};
  const eyeColor = look.eyes ?? "#2a1d18";
  const browColor = d.browColor ?? new THREE.Color(look.hair.color).multiplyScalar(0.7).getStyle();
  const [browR, browLen] = BROW_SIZE[d.brows ?? "normal"];
  const open = Math.max(0.06, f.eyeOpen * (1 - pose.blink));
  const happy = f.happyEyes > 0.5 && pose.blink < 0.5;
  const mouthOpen = clamp(f.mouthOpen + pose.talk * 0.8);
  // Speech shapes the mouth: wide for "ee", round and narrow for "oo".
  const shape = pose.mouthShape ?? { width: 1, round: 0 };
  const w = f.mouthWidth * shape.width;
  const mouthY = look.beard ? 0.135 : 0.13;
  const nose = d.nose ?? "button";

  return (
    <group>
      {/* ears */}
      {[-1, 1].map((side) => (
        <M key={`ear${side}`} position={[side * 0.262, 0.22, 0.01]} scale={[0.45, 1, 0.8]} color={look.skin} rough={0.75}>
          <sphereGeometry args={[0.06, 12, 10]} />
        </M>
      ))}

      {/* nose */}
      <group {...onFace(0, 0.183, nose === "round" ? 0.012 : 0.004)}>
        <M scale={nose === "round" ? [1.15, 0.95, 0.9] : [1, 0.85, 0.8]} color={shade(look.skin, 0.94)} rough={0.7}>
          <sphereGeometry args={[nose === "round" ? 0.045 : 0.026, 14, 10]} />
        </M>
      </group>

      {/* stubble: a translucent shell over the jaw */}
      {d.stubble && (
        <mesh position={[0, HEAD_CY, 0]}>
          <sphereGeometry args={[HEAD_R + 0.002, 28, 14, Math.PI * 0.5 - 0.95, 1.9, Math.PI * 0.7, Math.PI * 0.2]} />
          <meshStandardMaterial color={d.stubble} transparent opacity={0.18} depthWrite={false} roughness={1} />
        </mesh>
      )}

      {[-1, 1].map((side) => {
        const eye = onFace(side * 0.095, 0.24, -0.006);
        const brow = onFace(side * 0.1, 0.312 + f.browHeight, 0.004);
        const blush = onFace(side * 0.165, 0.16, 0.003);
        return (
          <group key={side}>
            <group position={eye.position} rotation={eye.rotation}>
              {happy ? (
                <mesh position={[0, -0.01, 0.01]}>
                  <torusGeometry args={[0.032, 0.009, 6, 16, Math.PI]} />
                  <meshStandardMaterial color={eyeColor} roughness={0.4} />
                </mesh>
              ) : (
                <>
                  <mesh scale={[0.85, 1.25 * open, 0.45]}>
                    <sphereGeometry args={[0.04, 16, 12]} />
                    <meshStandardMaterial color={eyeColor} roughness={0.3} />
                  </mesh>
                  {open > 0.4 && (
                    <mesh position={[0.012, 0.016 * Math.min(1, open), 0.02]}>
                      <sphereGeometry args={[0.011, 8, 6]} />
                      <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} />
                    </mesh>
                  )}
                  {d.lashes && open > 0.4 && (
                    <mesh position={[side * 0.03, 0.03 * Math.min(1.2, open), 0.012]} rotation={[0, 0, side * -0.9]}>
                      <capsuleGeometry args={[0.006, 0.02, 3, 6]} />
                      <meshStandardMaterial color={eyeColor} roughness={0.5} />
                    </mesh>
                  )}
                </>
              )}
            </group>

            <group position={brow.position} rotation={brow.rotation}>
              <group rotation={[0, 0, -side * f.browAngle]}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <capsuleGeometry args={[browR, browLen, 4, 8]} />
                  <meshStandardMaterial color={browColor} roughness={0.8} />
                </mesh>
              </group>
            </group>

            <group position={blush.position} rotation={blush.rotation}>
              <mesh>
                <circleGeometry args={[0.038, 18]} />
                <meshBasicMaterial color={look.blush} transparent opacity={0.6 * f.blush} depthWrite={false} />
              </mesh>
            </group>

            {d.freckles &&
              FRECKLES.map(([x, y], i) => (
                <group key={i} {...onFace(side * x, y, 0.004)}>
                  <mesh>
                    <circleGeometry args={[0.0065, 8]} />
                    <meshBasicMaterial color={d.freckles} transparent opacity={0.75} depthWrite={false} />
                  </mesh>
                </group>
              ))}

            {d.sideburns && (
              <group {...onFace(side * 0.228, 0.16, -0.012)}>
                <M rotation={[0, 0, side * 0.25]} scale={[0.5, 1.5, 0.45]} color={d.sideburns} rough={0.9}>
                  <sphereGeometry args={[0.045, 12, 10]} />
                </M>
              </group>
            )}

            {look.glasses && (
              <group {...onFace(side * 0.095, 0.24, 0.03)}>
                <mesh>
                  <torusGeometry args={[0.058, 0.009, 6, 20]} />
                  <meshStandardMaterial color={look.glasses} metalness={0.5} roughness={0.35} />
                </mesh>
              </group>
            )}

            {look.moustache && (
              <group {...onFace(side * 0.035, mouthY + 0.03, 0.008)}>
                <M rotation={[0, 0, side * 0.35]} scale={[1.6, 0.7, 0.6]} color={look.moustache.color} rough={0.8}>
                  <sphereGeometry args={[0.028, 10, 8]} />
                </M>
                {look.moustache.curled && (
                  <M position={[side * 0.05, 0.014, 0]} rotation={[0, 0, side > 0 ? -0.4 : Math.PI + 0.4]} color={look.moustache.color} rough={0.8}>
                    <torusGeometry args={[0.014, 0.0055, 5, 10, Math.PI * 1.2]} />
                  </M>
                )}
              </group>
            )}
          </group>
        );
      })}

      {d.smudge && (
        <group {...onFace(0.15, 0.19, 0.005)}>
          <mesh rotation={[0, 0, 0.5]} scale={[1.5, 0.55, 1]}>
            <circleGeometry args={[0.022, 14]} />
            <meshStandardMaterial color={d.smudge} roughness={1} transparent opacity={0.6} depthWrite={false} />
          </mesh>
        </group>
      )}

      {look.glasses && (
        <group {...onFace(0, 0.25, 0.035)}>
          <mesh>
            <boxGeometry args={[0.07, 0.012, 0.012]} />
            <meshStandardMaterial color={look.glasses} metalness={0.5} roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* mouth */}
      <group {...onFace(0, mouthY, 0.002)}>
        {mouthOpen > 0.05 ? (
          <mesh scale={[0.03 * w * (1 - 0.4 * shape.round), 0.012 + mouthOpen * 0.045 * (1 + 0.15 * shape.round), 0.01]}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color={MOUTH} />
          </mesh>
        ) : Math.abs(f.mouthCurve) < 0.15 ? (
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.006, 0.04 * w, 4, 6]} />
            <meshStandardMaterial color={MOUTH} />
          </mesh>
        ) : f.mouthCurve > 0 ? (
          <mesh rotation={[0, 0, Math.PI]} scale={[w, 0.5 + f.mouthCurve * 0.6, 1]}>
            <torusGeometry args={[0.03, 0.007, 6, 16, Math.PI]} />
            <meshStandardMaterial color={MOUTH} />
          </mesh>
        ) : (
          <mesh position={[0, -0.018, 0]} scale={[w, 0.5 - f.mouthCurve * 0.6, 1]}>
            <torusGeometry args={[0.03, 0.007, 6, 16, Math.PI]} />
            <meshStandardMaterial color={MOUTH} />
          </mesh>
        )}
      </group>
    </group>
  );
};
