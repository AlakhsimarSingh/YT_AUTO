import type { CharacterLook } from "../types";
import { GOLD, HEAD_CY, HEAD_R, M, onFace, shade } from "./prims";

// Point on a sphere around the head centre: polar angle from the top, azimuth
// from the front (positive = character's left, +x).
const onSkull = (polar: number, azimuth: number, r = HEAD_R): [number, number, number] => [
  r * Math.sin(polar) * Math.sin(azimuth),
  HEAD_CY + r * Math.cos(polar),
  r * Math.sin(polar) * Math.cos(azimuth),
];

const Cap: React.FC<{ color: string }> = ({ color }) => (
  <M position={[0, 0.27, -0.015]} rotation={[-0.38, 0, 0]} color={color} rough={0.7}>
    <sphereGeometry args={[0.29, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
  </M>
);

// Balding ring around the back of the head, ear to ear: a soft mass of hair
// (overlapping lumps), so it still reads as hair from behind.
const RING_AZ = Array.from({ length: 9 }, (_, i) => 1.75 + (i * (2 * Math.PI - 3.5)) / 8);
const Ring: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {RING_AZ.map((az, i) => (
      <M key={i} position={onSkull(1.6, az, HEAD_R - 0.02)} scale={[1, 1.15, 1]} color={i % 2 ? shade(color, 1.08) : color} rough={0.85}>
        <sphereGeometry args={[0.085, 12, 10]} />
      </M>
    ))}
    {RING_AZ.filter((_, i) => i % 2).map((az, i) => (
      <M key={`u${i}`} position={onSkull(1.35, az, HEAD_R - 0.03)} color={color} rough={0.85}>
        <sphereGeometry args={[0.07, 10, 8]} />
      </M>
    ))}
  </group>
);

export const Hair: React.FC<{ look: CharacterLook }> = ({ look }) => {
  const c = look.hair.color;
  const hi = shade(c, 1.18);
  switch (look.hair.style) {
    case "bun":
      return (
        <group>
          <Cap color={c} />
          {/* swept fringe */}
          {[-0.13, -0.04, 0.06, 0.14].map((x, i) => (
            <M
              key={i}
              position={[x, 0.42 - Math.abs(x) * 0.35, 0.205 - Math.abs(x) * 0.25]}
              rotation={[0.9, x * 1.8, 0]}
              scale={[1.1, 0.7, 0.55]}
              color={i % 2 ? hi : c}
              rough={0.7}
            >
              <sphereGeometry args={[0.085, 12, 8]} />
            </M>
          ))}
          {/* loose locks framing the face */}
          {[-1, 1].map((s) => (
            <M key={s} position={[s * 0.238, 0.17, 0.085]} rotation={[0.15, 0, s * 0.12]} color={c} rough={0.7}>
              <capsuleGeometry args={[0.028, 0.13, 4, 8]} />
            </M>
          ))}
          {/* bun, its tie, and a stray wisp */}
          <M position={[0, 0.55, -0.1]} color={c} rough={0.7}>
            <sphereGeometry args={[0.11, 14, 10]} />
          </M>
          <M position={[0.03, 0.6, -0.04]} rotation={[0.4, 0.3, 0.6]} color={hi} rough={0.7}>
            <torusGeometry args={[0.06, 0.012, 5, 12, Math.PI]} />
          </M>
          {look.hair.accent && (
            <M position={[0, 0.48, -0.12]} rotation={[0.35, 0, 0]} color={look.hair.accent}>
              <torusGeometry args={[0.075, 0.018, 6, 16]} />
            </M>
          )}
          <M position={[0.04, 0.6, 0.12]} rotation={[-0.4, 0, -0.8]} color={c} rough={0.7}>
            <torusGeometry args={[0.04, 0.007, 4, 10, Math.PI * 1.1]} />
          </M>
        </group>
      );
    case "short":
      return (
        <group>
          <Cap color={c} />
          {[-1, 1].map((s) => (
            <M key={s} position={[s * 0.235, 0.24, -0.04]} scale={[0.6, 1, 0.9]} color={c} rough={0.7}>
              <sphereGeometry args={[0.08, 12, 8]} />
            </M>
          ))}
          {/* fringe falling over the brow */}
          {[-0.1, 0.0, 0.1].map((x, i) => (
            <M key={i} position={[x, 0.42, 0.19]} rotation={[1.1, 0, x * 2]} scale={[1, 1.4, 0.5]} color={i === 1 ? hi : c} rough={0.7}>
              <coneGeometry args={[0.055, 0.11, 6]} />
            </M>
          ))}
        </group>
      );
    case "messy":
      return (
        <group>
          <Cap color={c} />
          {[
            [0.1, 0.5, 0.12, 0.5, 0.3],
            [-0.12, 0.5, 0.1, 0.4, -0.4],
            [0, 0.53, 0.02, -0.1, 0],
            [0.2, 0.42, 0, 0, 0.9],
            [-0.21, 0.42, -0.02, 0, -0.9],
            [0.05, 0.45, -0.2, -0.7, 0.2],
            [0.24, 0.3, 0.1, 0.2, 1.3],
            [-0.24, 0.3, 0.1, 0.2, -1.3],
          ].map(([x, y, z, rx, rz], i) => (
            <M key={i} position={[x, y, z]} rotation={[rx, 0, -rz]} color={i % 3 ? c : hi} rough={0.7}>
              <coneGeometry args={[0.05, 0.13, 5]} />
            </M>
          ))}
        </group>
      );
    case "ring":
      return <Ring color={c} />;
    case "tufts":
      return (
        <group>
          <Ring color={c} />
          {/* wild tufts sticking out above the ears */}
          {[-1, 1].map((s) =>
            [0.32, 0.24, 0.16].map((y, i) => (
              <M
                key={`${s}${i}`}
                position={[s * (0.27 + i * 0.012), y, -0.06 + i * 0.02]}
                rotation={[0, 0, -s * (1.25 + i * 0.25)]}
                color={i === 1 ? hi : c}
                rough={0.8}
              >
                <coneGeometry args={[0.045, 0.14 - i * 0.02, 5]} />
              </M>
            )),
          )}
          {/* a few strands combed over the top */}
          {[-0.05, 0.04].map((x, i) => (
            <M key={i} position={[x, 0.49, -0.04]} rotation={[0, 0, Math.PI / 2 + x * 3]} color={c} rough={0.8}>
              <torusGeometry args={[0.06, 0.006, 4, 10, Math.PI * 0.6]} />
            </M>
          ))}
        </group>
      );
    case "curls": {
      // Only the curls that show around a headscarf: hairline and nape.
      const front = [-0.85, -0.5, -0.17, 0.17, 0.5, 0.85];
      return (
        <group>
          {front.map((az, i) => (
            <M key={i} position={onSkull(1.08 + Math.abs(az) * 0.22, az, HEAD_R + 0.01)} color={i % 2 ? hi : c} rough={0.7}>
              <sphereGeometry args={[0.048, 10, 8]} />
            </M>
          ))}
          {[-1.25, 1.25].map((az, i) => (
            <M key={`t${i}`} position={onSkull(1.45, az, HEAD_R + 0.005)} scale={[0.8, 1.3, 0.8]} color={c} rough={0.7}>
              <sphereGeometry args={[0.045, 10, 8]} />
            </M>
          ))}
        </group>
      );
    }
    case "none":
    default:
      return null;
  }
};

export const Hat: React.FC<{ hat: NonNullable<CharacterLook["hat"]> }> = ({ hat }) => {
  const { color, band, size = 1 } = hat;
  switch (hat.type) {
    case "cap":
      return (
        <group rotation={[-0.15, 0.18, 0]} scale={size} position={[0, 0.27 * (1 - size), 0]}>
          <M position={[0, 0.28, 0]} color={color}>
            <sphereGeometry args={[0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          </M>
          {/* panel seams */}
          {[0, 1, 2].map((i) => (
            <M key={i} position={[0, 0.28, 0]} rotation={[0, (i * Math.PI) / 3, 0]} color={shade(color, 0.82)}>
              <torusGeometry args={[0.302, 0.004, 4, 24, Math.PI]} />
            </M>
          ))}
          <M position={[0, 0.355, 0.24]} rotation={[0.32, 0, 0]} scale={[1, 1, 0.9]} color={band ?? color}>
            <cylinderGeometry args={[0.17, 0.17, 0.025, 20, 1, false, -Math.PI / 2, Math.PI]} />
          </M>
          <M position={[0, 0.585, 0]} color={band ?? color}>
            <sphereGeometry args={[0.035, 8, 6]} />
          </M>
        </group>
      );
    case "wide":
      return (
        <group position={[0, 0.43, 0]} rotation={[-0.1, 0, 0.05]} scale={size}>
          <M color={color}>
            <cylinderGeometry args={[0.47, 0.47, 0.025, 28]} />
          </M>
          {/* brim edge rolled up slightly */}
          <M position={[0, 0.015, 0]} rotation={[Math.PI / 2, 0, 0]} color={shade(color, 0.85)}>
            <torusGeometry args={[0.465, 0.014, 5, 32]} />
          </M>
          <M position={[0, 0.1, 0]} color={color}>
            <cylinderGeometry args={[0.19, 0.23, 0.2, 20]} />
          </M>
          <M position={[0, 0.2, 0]} scale={[1, 0.25, 1]} color={shade(color, 0.92)}>
            <sphereGeometry args={[0.19, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </M>
          {band && (
            <M position={[0, 0.03, 0]} color={band}>
              <cylinderGeometry args={[0.232, 0.232, 0.04, 20]} />
            </M>
          )}
          {hat.feather && (
            <group position={[0.2, 0.06, 0.1]} rotation={[0.2, 0.5, -0.9]}>
              <M color={hat.feather} scale={[0.5, 1, 0.25]}>
                <coneGeometry args={[0.03, 0.14, 6]} />
              </M>
              <M position={[0, -0.05, 0]} color={GOLD} metal={0.4} rough={0.4}>
                <sphereGeometry args={[0.014, 6, 6]} />
              </M>
            </group>
          )}
        </group>
      );
    case "tophat":
      return (
        <group position={[0.05, 0.5, -0.02]} rotation={[0, 0, -0.18]} scale={size}>
          <M color={color} rough={0.5}>
            <cylinderGeometry args={[0.17, 0.17, 0.02, 20]} />
          </M>
          <M position={[0, 0.12, 0]} color={color} rough={0.5}>
            <cylinderGeometry args={[0.115, 0.105, 0.22, 20]} />
          </M>
          {band && (
            <M position={[0, 0.04, 0]} color={band}>
              <cylinderGeometry args={[0.113, 0.113, 0.04, 20]} />
            </M>
          )}
          {hat.feather && (
            <M position={[0.1, 0.1, 0.02]} rotation={[0, 0, -0.35]} scale={[0.4, 1, 0.25]} color={hat.feather}>
              <coneGeometry args={[0.03, 0.16, 6]} />
            </M>
          )}
        </group>
      );
    case "headscarf":
      // Tied scarf: sits back from the hairline, wraps the nape, knotted on top.
      return (
        <group>
          <M position={[0, 0.27, -0.03]} rotation={[-0.6, 0, 0]} color={color} rough={0.9}>
            <sphereGeometry args={[0.295, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          </M>
          {/* hem band along the edge */}
          <M position={[0, 0.225, 0.001]} rotation={[-0.6 - Math.PI / 2, 0, 0]} color={band ?? color} rough={0.9}>
            <torusGeometry args={[0.284, 0.016, 6, 32]} />
          </M>
          {/* polka dots */}
          {[
            [0.3, 0.6],
            [0.55, -0.5],
            [0.75, 0.2],
            [0.45, 1.3],
            [0.45, -1.4],
            [0.95, 1.0],
            [0.95, -0.9],
          ].map(([polar, az], i) => (
            <group key={i} position={[0, 0.27, -0.03]} rotation={[-0.6, 0, 0]}>
              <mesh
                position={[
                  0.299 * Math.sin(polar) * Math.sin(az),
                  0.299 * Math.cos(polar),
                  0.299 * Math.sin(polar) * Math.cos(az),
                ]}
                rotation={[polar - Math.PI / 2, az, 0, "YXZ"]}
              >
                <circleGeometry args={[0.025, 12]} />
                <meshStandardMaterial color="#fff6ee" roughness={0.9} />
              </mesh>
            </group>
          ))}
          {/* knot on top with two ears */}
          <group position={[0, 0.535, 0.08]} rotation={[0.35, 0, 0]}>
            <M color={band ?? color} rough={0.9}>
              <sphereGeometry args={[0.045, 10, 8]} />
            </M>
            {[-1, 1].map((s) => (
              <M key={s} position={[s * 0.07, 0.035, 0]} rotation={[0, 0, -s * 0.9]} scale={[0.55, 1.35, 0.45]} color={color} rough={0.9}>
                <sphereGeometry args={[0.055, 10, 8]} />
              </M>
            ))}
          </group>
        </group>
      );
  }
};

// Head-mounted accessories (inside the scaled head group).
export const HeadAccessories: React.FC<{ look: CharacterLook }> = ({ look }) => (
  <>
    {look.accessories?.map((a, i) => {
      switch (a.type) {
        case "loupe": {
          const lens = onFace(0.1, 0.39, 0.01);
          return (
            <group key={i}>
              {/* strap around the head */}
              <M position={[0, 0.36, -0.01]} rotation={[Math.PI / 2 - 0.25, 0, 0]} color={a.band}>
                <torusGeometry args={[0.262, 0.013, 6, 32]} />
              </M>
              <group position={lens.position} rotation={lens.rotation}>
                <M position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]} color="#2a2420" rough={0.4}>
                  <cylinderGeometry args={[0.042, 0.05, 0.065, 16]} />
                </M>
                <M position={[0, 0, 0.065]} color={GOLD} metal={0.7} rough={0.3}>
                  <torusGeometry args={[0.04, 0.008, 6, 16]} />
                </M>
                <mesh position={[0, 0, 0.064]}>
                  <circleGeometry args={[0.036, 16]} />
                  <meshStandardMaterial color="#a8d4e8" roughness={0.05} metalness={0.3} />
                </mesh>
              </group>
            </group>
          );
        }
        case "earrings":
          return [-1, 1].map((s) => (
            <M key={`${i}${s}`} position={[s * 0.27, 0.15, 0.02]} rotation={[0, Math.PI / 2, 0]} color={a.color} metal={0.7} rough={0.3}>
              <torusGeometry args={[0.022, 0.006, 6, 14]} />
            </M>
          ));
        default:
          return null;
      }
    })}
  </>
);
