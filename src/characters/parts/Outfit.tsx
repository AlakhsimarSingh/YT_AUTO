import * as THREE from "three";
import { mulberry32 } from "../../lib/math";
import { BELLY_Y, SATCHEL } from "../body";
import type { CharacterLook } from "../types";
import { Band, GOLD, M, onCone, shade, type Cone } from "./prims";

// Front-facing arc of a band (apron hem): `arc` radians centred on the front.
const ArcBand: React.FC<{ y: number; r: number; arc: number; tube: number; color: string }> = ({ y, r, arc, tube, color }) => (
  <group position={[0, y, 0]} rotation={[0, arc / 2 - Math.PI / 2, 0]}>
    <M rotation={[Math.PI / 2, 0, 0]} color={color}>
      <torusGeometry args={[r, tube, 5, 20, arc]} />
    </M>
  </group>
);

// Open cone shell covering `arc` radians centred on angle `center` (0 = front).
const Shell: React.FC<{ cone: Cone; center: number; arc: number; color: string; out?: number }> = ({
  cone,
  center,
  arc,
  color,
  out = 0,
}) => (
  <M position={[0, (cone.yBottom + cone.yTop) / 2, 0]} color={color} side={THREE.DoubleSide}>
    <cylinderGeometry
      args={[cone.rTop + out, cone.rBottom + out, cone.yTop - cone.yBottom, 24, 1, true, center - arc / 2, arc]}
    />
  </M>
);

const Button: React.FC<{ frame: ReturnType<typeof onCone>; color: string; r?: number }> = ({ frame, color, r = 0.016 }) => (
  <group position={frame.position} rotation={frame.rotation}>
    <M rotation={[Math.PI / 2, 0, 0]} color={color} rough={0.4} metal={color === GOLD ? 0.7 : 0}>
      <cylinderGeometry args={[r, r, 0.008, 12]} />
    </M>
  </group>
);

// Everything worn on the torso. Rendered inside the upper-body group, so it
// leans, hunches and breathes with the body.
export const Outfit: React.FC<{ look: CharacterLook; h: number; w: number; sway: number }> = ({ look, h, w, sway }) => {
  const belly = look.build.belly ?? 0;
  const torso: Cone = { rBottom: 0.2 * w, rTop: 0.14 * w, yBottom: 0.45 * h, yTop: 0.71 * h };
  const skirtCone: Cone = { rBottom: 0.27 * w, rTop: 0.2 * w, yBottom: 0.29 * h, yTop: 0.49 * h };
  const bellyR = (0.2 + belly * 0.06) * w;
  const bellyC: [number, number, number] = [0, BELLY_Y * h, 0.05 * belly];
  const covered = !!look.coat;

  // Outermost body surface (torso cone or belly) along a horizontal ray at
  // height y, angle theta. Chest details drape onto this, so a big belly
  // carries its chain and bowtie instead of swallowing them.
  const surfaceR = (theta: number, y: number) => {
    const t = (y - torso.yBottom) / (torso.yTop - torso.yBottom);
    let r = torso.rBottom + (torso.rTop - torso.rBottom) * Math.min(1, Math.max(0, t));
    if (belly > 0) {
      const dz = Math.cos(theta);
      const K = bellyR * bellyR - ((y - bellyC[1]) / 0.85) ** 2;
      const disc = dz * dz * bellyC[2] ** 2 - bellyC[2] ** 2 + K;
      if (disc > 0) r = Math.max(r, dz * bellyC[2] + Math.sqrt(disc));
    }
    return r;
  };
  const onBody = (theta: number, y: number, out = 0.006) => {
    const r = surfaceR(theta, y) + out;
    const slope = (surfaceR(theta, y - 0.01) - surfaceR(theta, y + 0.01)) / 0.02;
    return {
      position: [r * Math.sin(theta), y, r * Math.cos(theta)] as [number, number, number],
      rotation: [-Math.atan(slope), theta, 0, "YXZ"] as [number, number, number, "YXZ"],
    };
  };

  return (
    <>
      <M position={[0, 0.58 * h, 0]} color={look.top}>
        <cylinderGeometry args={[torso.rTop, torso.rBottom, torso.yTop - torso.yBottom, 18]} />
      </M>

      {/* neck */}
      <M position={[0, 0.735 * h, 0]} color={look.skin}>
        <cylinderGeometry args={[0.055, 0.065, 0.06 * h, 12]} />
      </M>

      {look.topStyle === "knit" && !covered && (
        <>
          {/* sweater worn out over the waistband, finished with a rib band */}
          <M position={[0, 0.46 * h, 0]} color={look.top}>
            <cylinderGeometry args={[0.208 * w, 0.228 * w, 0.08 * h, 18]} />
          </M>
          <M position={[0, 0.425 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color={shade(look.top, 0.82)}>
            <torusGeometry args={[0.226 * w, 0.02, 6, 28]} />
          </M>
          {!look.scarf && (
            <M position={[0, 0.715 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color={shade(look.top, 0.9)}>
              <torusGeometry args={[0.105 * w, 0.035, 8, 20]} />
            </M>
          )}
          {/* cable-knit ridges down the front */}
          {[-0.45, 0, 0.45].map((th) => (
            <group key={th} {...onCone(torso, th, 0.585 * h, 0.002)}>
              <M scale={[1, 1, 0.5]} color={shade(look.top, 1.08)}>
                <capsuleGeometry args={[0.012, 0.2 * h, 3, 6]} />
              </M>
            </group>
          ))}
        </>
      )}

      {look.topStyle === "shirt" && (
        <>
          {[-1, 1].map((s) => (
            <group key={s} {...onCone(torso, s * 0.32, 0.69 * h, 0.006)}>
              <M rotation={[0, 0, s * 0.6]} scale={[1, 1, 0.25]} color={look.collar ?? "#ffffff"}>
                <coneGeometry args={[0.04, 0.08, 3]} />
              </M>
            </group>
          ))}
        </>
      )}

      {belly > 0 && (
        <M position={bellyC} scale={[1, 0.85, 1]} color={look.waistcoat ?? look.top}>
          <sphereGeometry args={[bellyR, 20, 16]} />
        </M>
      )}

      {look.waistcoat && (
        <>
          <Shell cone={torso} center={0} arc={2.2} out={0.008} color={look.waistcoat} />
          {/* lapel V showing the shirt */}
          <group {...onBody(0, (belly > 0 ? 0.69 : 0.655) * h, 0.004)}>
            <M rotation={[0, 0, Math.PI]} scale={[1, 1, 0.2]} color={look.top}>
              <coneGeometry args={[0.06, 0.13 * h, 3]} />
            </M>
          </group>
          {(belly > 0 ? [0.43, 0.5, 0.57] : [0.5, 0.56, 0.62]).map((y) => (
            <Button key={y} frame={onBody(0, y * h, 0.012)} color={GOLD} />
          ))}
        </>
      )}

      {look.coat && <Coat coat={look.coat} h={h} w={w} />}

      {look.apron && <Apron apron={look.apron} torso={torso} skirt={skirtCone} h={h} w={w} />}

      {look.scarf && (
        <>
          <M position={[0, 0.71 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color={look.scarf.color}>
            <torusGeometry args={[0.12 * w, 0.05, 8, 18]} />
          </M>
          <group position={[0.08, 0.66 * h, 0.15 * w]} rotation={[0.25, 0, 0.15 + sway * 2]}>
            <M position={[0, -0.06, 0]} color={look.scarf.color}>
              <boxGeometry args={[0.085, 0.2, 0.04]} />
            </M>
            {look.scarf.stripe &&
              [-0.02, -0.11].map((y) => (
                <M key={y} position={[0, y, 0]} color={look.scarf!.stripe!}>
                  <boxGeometry args={[0.088, 0.022, 0.043]} />
                </M>
              ))}
            {[-0.03, -0.01, 0.01, 0.03].map((x) => (
              <M key={x} position={[x, -0.18, 0]} color={look.scarf!.color}>
                <boxGeometry args={[0.009, 0.045, 0.02]} />
              </M>
            ))}
          </group>
        </>
      )}

      {look.dust && <Dust color={look.dust} cones={[torso, look.bottom.type === "skirt" ? skirtCone : torso]} />}

      {look.accessories?.map((a, i) => {
        switch (a.type) {
          case "suspenders":
            return [-1, 1].map((s) => (
              <group key={`${i}${s}`}>
                <group {...onCone(torso, s * 0.42, 0.58 * h, 0.004)}>
                  <M color={a.color}>
                    <boxGeometry args={[0.035, 0.27 * h, 0.008]} />
                  </M>
                  <M position={[0, -0.11 * h, 0.006]} color={GOLD} metal={0.6} rough={0.35}>
                    <boxGeometry args={[0.03, 0.022, 0.006]} />
                  </M>
                </group>
              </group>
            ));
          case "tie":
            return (
              <group key={i} {...onBody(0, 0.655 * h, 0.012)}>
                <M position={[0, 0.055 * h, 0.002]} scale={[1, 0.8, 0.6]} color={shade(a.color, 0.85)}>
                  <sphereGeometry args={[0.014, 8, 6]} />
                </M>
                <M position={[0, -0.005 * h, 0]} color={a.color} rough={0.5}>
                  <boxGeometry args={[0.024, 0.11 * h, 0.006]} />
                </M>
              </group>
            );
          case "bowtie":
            return (
              <group key={i} {...onBody(0, 0.715 * h, 0.025)}>
                {[-1, 1].map((s) => (
                  <M key={s} position={[s * 0.035, 0, 0]} rotation={[0, 0, (s * Math.PI) / 2]} scale={[1, 1, 0.5]} color={a.color}>
                    <coneGeometry args={[0.03, 0.06, 4]} />
                  </M>
                ))}
                <M color={shade(a.color, 0.8)}>
                  <sphereGeometry args={[0.016, 8, 6]} />
                </M>
              </group>
            );
          case "chainOfOffice": {
            // Links draped on the body surface, low at the front, up at the neck behind.
            const front = (belly > 0 ? 0.62 : 0.6) * h;
            const links = Array.from({ length: 26 }, (_, k) => {
              const th = -Math.PI + (k + 0.5) * ((2 * Math.PI) / 26);
              const u = Math.abs(th) / Math.PI;
              return onBody(th, front + (0.725 * h - front) * Math.pow(u, 0.6), 0.012);
            });
            const medal = onBody(0, front - 0.05, 0.016);
            return (
              <group key={i}>
                {links.map((l, k) => (
                  <M key={k} position={l.position} rotation={l.rotation} scale={[1.3, 0.8, 0.6]} color={a.color} metal={0.8} rough={0.25}>
                    <sphereGeometry args={[0.017, 8, 6]} />
                  </M>
                ))}
                <group position={medal.position} rotation={medal.rotation}>
                  <M rotation={[Math.PI / 2, 0, 0]} color={a.color} metal={0.85} rough={0.2}>
                    <cylinderGeometry args={[0.048, 0.048, 0.012, 20]} />
                  </M>
                  <M position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]} color="#7b3b5a">
                    <cylinderGeometry args={[0.028, 0.028, 0.01, 16]} />
                  </M>
                </group>
              </group>
            );
          }
          case "watchChain": {
            // Chain sags from the middle button to the side pocket, then the watch.
            const links = Array.from({ length: 10 }, (_, k) => {
              const u = k / 9;
              return onBody(u * 0.75, (0.5 - Math.sin(u * Math.PI) * 0.05 + u * 0.01) * h, 0.012);
            });
            const watch = onBody(0.85, 0.5 * h, 0.014);
            return (
              <group key={i}>
                {links.map((l, k) => (
                  <M key={k} position={l.position} color={a.color} metal={0.8} rough={0.25}>
                    <sphereGeometry args={[0.007, 6, 4]} />
                  </M>
                ))}
                <group position={watch.position} rotation={watch.rotation}>
                  <M rotation={[Math.PI / 2, 0, 0]} color={a.color} metal={0.85} rough={0.2}>
                    <cylinderGeometry args={[0.026, 0.026, 0.01, 16]} />
                  </M>
                  <mesh position={[0, 0, 0.006]}>
                    <circleGeometry args={[0.019, 16]} />
                    <meshStandardMaterial color="#fbf6ea" roughness={0.4} />
                  </mesh>
                </group>
              </group>
            );
          }
          case "satchel":
            return <Satchel key={i} {...a} h={h} w={w} />;
          default:
            return null;
        }
      })}
    </>
  );
};

// The coat cone must match bodyRadius() in ../body.ts, which arms collide with.
const Coat: React.FC<{ coat: NonNullable<CharacterLook["coat"]>; h: number; w: number }> = ({ coat, h, w }) => {
  const cone: Cone = { rBottom: 0.28 * w, rTop: 0.16 * w, yBottom: (coat.long ? 0.16 : 0.23) * h, yTop: 0.71 * h };
  const rough = coat.sheen ? 0.38 : 0.85;
  const dark = shade(coat.color, 0.7);
  const fastenings = coat.long ? [0.3, 0.4, 0.5, 0.6] : [0.36, 0.46, 0.56];
  return (
    <>
      <M position={[0, (cone.yBottom + cone.yTop) / 2, 0]} color={coat.color} rough={rough}>
        <cylinderGeometry args={[cone.rTop, cone.rBottom, cone.yTop - cone.yBottom, 20]} />
      </M>
      <Band cone={cone} y={cone.yBottom + 0.008} tube={0.012} color={dark} />
      {/* front opening */}
      <group {...onCone(cone, 0, (cone.yBottom + cone.yTop) / 2, 0.002)}>
        <M color={shade(coat.color, 0.55)}>
          <boxGeometry args={[0.012, cone.yTop - cone.yBottom, 0.006]} />
        </M>
      </group>

      {coat.collar === "high" ? (
        // Turned up against the wind; stops below the chin.
        <M position={[0, 0.735 * h, 0]} color={coat.color} rough={rough} side={THREE.DoubleSide}>
          <cylinderGeometry args={[0.15 * w, 0.135 * w, 0.07 * h, 20, 1, true, 0.35, Math.PI * 2 - 0.7]} />
        </M>
      ) : (
        [-1, 1].map((s) => (
          <group key={s} {...onCone(cone, s * 0.35, 0.665 * h, 0.012)}>
            <M rotation={[0, 0, s * -0.5]} scale={[1, 1, 0.25]} color={shade(coat.color, 0.85)}>
              <coneGeometry args={[0.055, 0.13, 3]} />
            </M>
          </group>
        ))
      )}

      {coat.toggles
        ? fastenings.map((y) => (
            <group key={y} {...onCone(cone, 0, y * h, 0.012)}>
              <M rotation={[0, 0, Math.PI / 2]} color={coat.toggles!} rough={0.5}>
                <capsuleGeometry args={[0.011, 0.045, 3, 6]} />
              </M>
              {/* rope loop */}
              <M position={[0.03, 0, -0.004]} rotation={[0, 0, Math.PI / 2]} color={dark}>
                <torusGeometry args={[0.014, 0.004, 4, 10]} />
              </M>
            </group>
          ))
        : fastenings.map((y) => (
            <Button key={y} frame={onCone(cone, 0.12, y * h, 0.004)} color={coat.buttons ?? shade(coat.color, 0.5)} r={0.017} />
          ))}

      {coat.belt && (
        <>
          <Band cone={cone} y={0.45 * h} tube={0.02} out={0.006} color={coat.belt} />
          <group {...onCone(cone, 0, 0.45 * h, 0.028)}>
            <M color="#b9a27a" metal={0.6} rough={0.35}>
              <boxGeometry args={[0.055, 0.045, 0.01]} />
            </M>
          </group>
        </>
      )}

      {[-1, 1].map((s) => (
        <group key={`p${s}`} {...onCone(cone, s * 0.75, (coat.long ? 0.3 : 0.32) * h, 0.004)}>
          <M color={shade(coat.color, 0.88)} rough={rough}>
            <boxGeometry args={[0.1, 0.08, 0.008]} />
          </M>
          <M position={[0, 0.035, 0.005]} color={dark} rough={rough}>
            <boxGeometry args={[0.104, 0.018, 0.006]} />
          </M>
        </group>
      ))}

      {coat.patches?.map((c, i) => {
        const spot = [
          [-0.55, 0.42, 0.25],
          [0.9, 0.55, -0.3],
          [-1.3, 0.3, 0.1],
        ][i % 3];
        return (
          <group key={`patch${i}`} {...onCone(cone, spot[0], spot[1] * h, 0.006)}>
            <M rotation={[0, 0, spot[2]]} color={c}>
              <boxGeometry args={[0.075, 0.065, 0.006]} />
            </M>
            {/* stitches */}
            {[-1, 1].map((s) => (
              <M key={s} position={[s * 0.03, 0, 0.004]} rotation={[0, 0, spot[2]]} color={shade(c, 1.5)}>
                <boxGeometry args={[0.004, 0.05, 0.003]} />
              </M>
            ))}
          </group>
        );
      })}

      {coat.hood && (
        <group position={[0, 0.675 * h, -0.18 * w]} rotation={[-0.25, 0, 0]}>
          <M scale={[1.25, 0.75, 0.6]} color={coat.color} rough={rough}>
            <sphereGeometry args={[0.13, 16, 12]} />
          </M>
          <M position={[0, 0.02, 0.04]} rotation={[Math.PI / 2 - 0.3, 0, 0]} scale={[1.2, 1, 1]} color={dark} rough={rough}>
            <torusGeometry args={[0.1, 0.022, 6, 18]} />
          </M>
        </group>
      )}
    </>
  );
};

const Apron: React.FC<{
  apron: NonNullable<CharacterLook["apron"]>;
  torso: Cone;
  skirt: Cone;
  h: number;
  w: number;
}> = ({ apron, torso, skirt, h, w }) => {
  const slope = (skirt.rBottom - skirt.rTop) / (skirt.yTop - skirt.yBottom);
  const apronCone: Cone = {
    rTop: skirt.rTop + 0.014,
    rBottom: skirt.rTop + 0.014 + slope * (0.49 - 0.25) * h,
    yTop: 0.49 * h,
    yBottom: 0.25 * h,
  };
  const bib: Cone = { ...torso, yBottom: 0.47 * h, yTop: 0.66 * h, rBottom: torso.rBottom - 0.004, rTop: torso.rTop + 0.012 };
  const pocket = onCone(apronCone, -0.32, 0.37 * h, 0.006);
  return (
    <>
      <Shell cone={apronCone} center={0} arc={2.2} color={apron.color} />
      <Shell cone={bib} center={0} arc={1.5} out={0.008} color={apron.color} />
      {apron.trim && <ArcBand y={apronCone.yBottom + 0.004} r={apronCone.rBottom} arc={2.2} tube={0.01} color={apron.trim} />}
      {/* waist tie, bow at the back, neck strap */}
      <M position={[0, 0.49 * h, 0]} rotation={[Math.PI / 2, 0, 0]} color={apron.color}>
        <torusGeometry args={[skirt.rTop + 0.016, 0.014, 6, 24]} />
      </M>
      {[-1, 1].map((s) => (
        <M key={s} position={[s * 0.045, 0.49 * h, -(skirt.rTop + 0.03)]} rotation={[0, 0, s * 1.1]} scale={[0.6, 1.3, 0.4]} color={apron.color}>
          <sphereGeometry args={[0.04, 8, 6]} />
        </M>
      ))}
      <M position={[0, 0.7 * h, -0.005]} rotation={[Math.PI / 2 + 0.45, 0, 0]} color={apron.color}>
        <torusGeometry args={[0.13 * w, 0.01, 5, 20]} />
      </M>
      <group position={pocket.position} rotation={pocket.rotation}>
        <M color={shade(apron.color, 0.93)}>
          <boxGeometry args={[0.1, 0.085, 0.008]} />
        </M>
        <M position={[0, 0.04, 0.005]} color={apron.trim ?? shade(apron.color, 0.85)}>
          <boxGeometry args={[0.102, 0.012, 0.006]} />
        </M>
        {apron.spoon && (
          <group position={[0.015, 0.06, 0.01]} rotation={[0, 0, -0.2]}>
            <M color="#b07a48">
              <capsuleGeometry args={[0.009, 0.09, 3, 6]} />
            </M>
            <M position={[0, 0.07, 0]} scale={[1, 1.4, 0.5]} color="#b07a48">
              <sphereGeometry args={[0.022, 10, 8]} />
            </M>
          </group>
        )}
      </group>
    </>
  );
};

// Flour on a baker: a few pale specks, seeded so they never move.
const Dust: React.FC<{ color: string; cones: Cone[] }> = ({ color, cones }) => {
  const rand = mulberry32(911);
  return (
    <>
      {cones.flatMap((cone, ci) =>
        Array.from({ length: 7 }, (_, i) => {
          const th = (rand() - 0.5) * 2.2;
          const y = cone.yBottom + (0.1 + rand() * 0.8) * (cone.yTop - cone.yBottom);
          const r = 0.006 + rand() * 0.009;
          return (
            <group key={`${ci}-${i}`} {...onCone(cone, th, y, 0.016)}>
              <mesh>
                <circleGeometry args={[r, 8]} />
                <meshStandardMaterial color={color} roughness={1} transparent opacity={0.7} depthWrite={false} />
              </mesh>
            </group>
          );
        }),
      )}
    </>
  );
};

const Satchel: React.FC<{ color: string; strap: string; letter?: boolean; h: number; w: number }> = ({ color, strap, letter, h, w }) => (
  <>
    {/* strap: a flat band across the chest, left shoulder to right hip */}
    <group position={[0, 0.58 * h, 0]} rotation={[0, 0, 0.62]}>
      <M scale={[1.28, 1, 1.05]} color={strap} side={THREE.DoubleSide}>
        <cylinderGeometry args={[0.2 * w, 0.2 * w, 0.04, 24, 1, true]} />
      </M>
    </group>
    <group position={[SATCHEL[0] * w, SATCHEL[1] * h, SATCHEL[2]]} rotation={[0, -1.9, 0.05]}>
      <M color={color}>
        <boxGeometry args={[0.17, 0.13, 0.06]} />
      </M>
      <M position={[0, 0.03, 0.032]} rotation={[-0.06, 0, 0]} color={shade(color, 0.8)}>
        <boxGeometry args={[0.172, 0.08, 0.008]} />
      </M>
      <M position={[0, 0.0, 0.04]} color={GOLD} metal={0.6} rough={0.35}>
        <boxGeometry args={[0.022, 0.018, 0.006]} />
      </M>
      {letter && (
        <M position={[0.04, 0.085, 0]} rotation={[0, 0, 0.15]} color="#f6efe0">
          <boxGeometry args={[0.1, 0.06, 0.008]} />
        </M>
      )}
    </group>
  </>
);
