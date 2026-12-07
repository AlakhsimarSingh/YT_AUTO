import { useMemo } from "react";
import * as THREE from "three";
import { mulberry32, noise2 } from "../../lib/math";
import { FallingLeaves, Motes } from "../Atmosphere";
import { Ground } from "../Ground";
import { Backdrop, Lantern, Meadow, type MeadowArea } from "../Props";
import { Willow } from "../Willow";
import type { Vec3 } from "../layout";
import {
  BENCH,
  BOAT,
  BRIDGE,
  bridgePathDistance,
  deckHeight,
  HOUSE,
  HOUSE_DOOR,
  HOUSE_WINDOW,
  LAMP,
  MILL,
  MOORING,
  STREAM,
  streamBanks,
  WILLOWS,
} from "./bridge";
import type { SetProps } from "./sets";

type P = { palette: SetProps["palette"] };

// --- the water -------------------------------------------------------------------------------------
const Water: React.FC<P & { frame: number; fps: number }> = ({ palette, frame, fps }) => {
  const t = frame / fps;
  // Water takes the sky's colour over a cool green-blue of its own.
  // The water's own colour (deep teal with the sky in it), lit from within, so a
  // warm evening light can't turn it beige: it reads as water at every time of day.
  const waterGlow = useMemo(() => new THREE.Color("#1f6f86").lerp(new THREE.Color(palette.skyMid), 0.12).getStyle(), [palette]);
  const pads = useMemo(() => {
    const r = mulberry32(77);
    return Array.from({ length: 26 }, () => ({ x: -9 + r() * 7.5 + (r() > 0.5 ? 10 : 0), z: STREAM.far + 0.5 + r() * 3.2, s: 0.12 + r() * 0.12, a: r() * 6 })).filter((p) => Math.abs(p.x) > 1.3);
  }, []);
  const glints = useMemo(() => {
    const r = mulberry32(31);
    return Array.from({ length: 30 }, () => ({ x: -14 + r() * 28, z: STREAM.far + 0.3 + r() * (STREAM.near - STREAM.far - 0.6), w: 0.05 + r() * 0.07, p: r() * 10 }));
  }, []);
  // Rings spreading from where the willow strands touch the water and around the boat.
  const rings = [
    { x: -3.0, z: -1.5, p: 0 },
    { x: 4.3, z: -2.2, p: 1.3 },
    { x: 3.7, z: -5.0, p: 2.1 },
    { x: -7.6, z: -4.7, p: 0.7 },
  ];
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, STREAM.surface, (STREAM.near + STREAM.far) / 2]}>
        <planeGeometry args={[90, STREAM.near - STREAM.far + 1.6]} />
        <meshStandardMaterial color="#0e2329" emissive={waterGlow} emissiveIntensity={0.3 + 0.35 * palette.light.hemi} roughness={1} metalness={0} />
      </mesh>
      {pads.map((p, i) => (
        <mesh key={i} position={[p.x, STREAM.surface + 0.01, p.z]} rotation={[0, p.a, 0]}>
          <cylinderGeometry args={[p.s, p.s, 0.01, 9, 1, false, 0.3, Math.PI * 1.8]} />
          <meshStandardMaterial color="#5f7f42" roughness={0.6} flatShading />
        </mesh>
      ))}
      {/* glints: thin bright streaks drifting on the surface where it catches the sky */}
      {glints.map((g, i) => {
        const k = (Math.sin(t * 1.7 + g.p) + 1) / 2;
        return (
          <mesh key={`g${i}`} position={[g.x + Math.sin(t * 0.3 + g.p) * 0.3, STREAM.surface + 0.015, g.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[3.5, 1, 1]}>
            <circleGeometry args={[g.w, 10]} />
            <meshBasicMaterial color={palette.skyHorizon} transparent opacity={0.08 + k * 0.25} />
          </mesh>
        );
      })}
      {rings.map((r, i) => {
        const k = ((t * 0.35 + r.p) % 1 + 1) % 1;
        return (
          <mesh key={i} position={[r.x, STREAM.surface + 0.012, r.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.1 + k * 0.9, 0.13 + k * 0.9, 28]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={(1 - k) * 0.22} />
          </mesh>
        );
      })}
    </group>
  );
};

const Reeds: React.FC<P & { frame: number; fps: number }> = ({ palette, frame, fps }) => {
  const reeds = useMemo(() => {
    const r = mulberry32(5);
    const out: { x: number; z: number; h: number; ph: number }[] = [];
    for (let i = 0; out.length < 140 && i < 2000; i++) {
      const bank = r() > 0.5 ? STREAM.near + 0.05 : STREAM.far - 0.05;
      const x = -16 + r() * 32;
      if (Math.abs(x) < 1.4 || (x > 2.8 && x < 4.8 && bank > -3)) continue; // the bridge, the mooring
      out.push({ x, z: bank + (r() - 0.5) * 0.5, h: 0.5 + r() * 0.6, ph: r() * 6 });
    }
    return out;
  }, []);
  const t = frame / fps;
  return (
    <group>
      {reeds.map((d, i) => (
        <mesh key={i} position={[d.x, streamBanks(d.x, d.z) + d.h / 2 - 0.05, d.z]} rotation={[Math.sin(t * 1.3 + d.ph) * 0.06, 0, Math.sin(t * 1.1 + d.ph) * 0.08]}>
          <coneGeometry args={[0.025, d.h, 3]} />
          <meshStandardMaterial color={i % 3 ? palette.grassDark : "#9a8a4e"} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
};

// --- the bridge --------------------------------------------------------------------------------------
const Footbridge: React.FC<P> = ({ palette }) => {
  const len = BRIDGE.from - BRIDGE.to;
  const planks = 26;
  const slope = (t: number) => Math.atan((BRIDGE.rise * Math.PI * Math.cos(Math.PI * t)) / len);
  const posts = 9;
  const wood = "#8a6446";
  return (
    <group>
      {Array.from({ length: planks }, (_, i) => {
        const t = (i + 0.5) / planks;
        const z = BRIDGE.from - t * len;
        return (
          <mesh key={i} position={[0, deckHeight(t) - 0.04, z]} rotation={[slope(t), 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[BRIDGE.halfWidth * 2 + 0.06, 0.07, (len / planks) * 0.94]} />
            <meshStandardMaterial color={i % 2 ? wood : "#7d5a3e"} roughness={0.95} />
          </mesh>
        );
      })}
      {/* the two beams under the deck */}
      {[-1, 1].map((s) =>
        Array.from({ length: 8 }, (_, i) => {
          const t = (i + 0.5) / 8;
          return (
            <mesh key={`${s}-${i}`} position={[s * (BRIDGE.halfWidth - 0.05), deckHeight(t) - 0.16, BRIDGE.from - t * len]} rotation={[slope(t), 0, 0]} castShadow>
              <boxGeometry args={[0.12, 0.18, len / 8 + 0.02]} />
              <meshStandardMaterial color="#5e4330" roughness={1} />
            </mesh>
          );
        }),
      )}
      {/* rails: posts, and a handrail running from post to post */}
      {[-1, 1].map((s) =>
        Array.from({ length: posts }, (_, i) => {
          const t = i / (posts - 1);
          const z = BRIDGE.from - 0.3 - t * (len - 0.6);
          const tt = (BRIDGE.from - z) / len;
          const y = deckHeight(tt);
          const next = i < posts - 1 ? BRIDGE.from - 0.3 - ((i + 1) / (posts - 1)) * (len - 0.6) : null;
          const y2 = next !== null ? deckHeight((BRIDGE.from - next) / len) : y;
          return (
            <group key={`${s}-${i}`}>
              <mesh position={[s * (BRIDGE.halfWidth + 0.02), y + 0.45, z]} castShadow>
                <boxGeometry args={[0.07, 0.9, 0.07]} />
                <meshStandardMaterial color={wood} roughness={0.9} />
              </mesh>
              {next !== null && (
                <mesh position={[s * (BRIDGE.halfWidth + 0.02), (y + y2) / 2 + 0.9, (z + next) / 2]} rotation={[Math.atan2(y2 - y, z - next), 0, 0]} castShadow>
                  <boxGeometry args={[0.08, 0.06, Math.hypot(z - next, y2 - y) + 0.04]} />
                  <meshStandardMaterial color="#9a7352" roughness={0.8} />
                </mesh>
              )}
            </group>
          );
        }),
      )}
      {/* stone footings at each end, and two piles in the water */}
      {[BRIDGE.from - 0.1, BRIDGE.to + 0.1].map((z, i) => (
        <mesh key={i} position={[0, -0.15, z]} castShadow receiveShadow>
          <boxGeometry args={[BRIDGE.halfWidth * 2 + 0.5, 0.5, 0.7]} />
          <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
        </mesh>
      ))}
      {[0.3, 0.7].flatMap((t) =>
        [-1, 1].map((s) => (
          <mesh key={`${t}-${s}`} position={[s * (BRIDGE.halfWidth - 0.08), (deckHeight(t) + STREAM.bed) / 2 - 0.1, BRIDGE.from - t * len]}>
            <cylinderGeometry args={[0.09, 0.11, deckHeight(t) - STREAM.bed, 6]} />
            <meshStandardMaterial color="#4e3a2a" roughness={1} />
          </mesh>
        )),
      )}
    </group>
  );
};

// --- the Marsh house ----------------------------------------------------------------------------------
// Built wall by wall so the upstairs window is a real opening: from the
// bridge you see into the lit room behind it, and whoever stands there.
const MarshHouse: React.FC<P> = ({ palette }) => {
  const { x0, x1, zFront, zBack, eaves } = HOUSE;
  const w = x1 - x0;
  const d = zFront - zBack;
  const cx = (x0 + x1) / 2;
  const cz = (zFront + zBack) / 2;
  const T = 0.22; // wall thickness
  const wallC = "#d8cdb8";
  const stoneC = "#b9ad98";
  const wx = HOUSE_WINDOW.x;
  const ww = HOUSE_WINDOW.width;
  const lit = palette.light.windows;
  const box = (key: string, pos: Vec3, size: Vec3, color: string, extra: Partial<{ emissive: string; ei: number }> = {}) => (
    <mesh key={key} position={pos} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.95} emissive={extra.emissive ?? "#000000"} emissiveIntensity={extra.ei ?? 0} />
    </mesh>
  );
  // Front wall: everything except the upstairs window hole (and the door, drawn over it).
  const fz = zFront - T / 2;
  const left = wx - ww / 2;
  const right = wx + ww / 2;
  return (
    <group>
      {box("front-low", [cx, HOUSE_WINDOW.y0 / 2, fz], [w, HOUSE_WINDOW.y0, T], wallC)}
      {box("front-top", [cx, (HOUSE_WINDOW.y1 + eaves) / 2, fz], [w, eaves - HOUSE_WINDOW.y1, T], wallC)}
      {box("front-left", [(x0 + left) / 2, (HOUSE_WINDOW.y0 + HOUSE_WINDOW.y1) / 2, fz], [left - x0, HOUSE_WINDOW.y1 - HOUSE_WINDOW.y0, T], wallC)}
      {box("front-right", [(right + x1) / 2, (HOUSE_WINDOW.y0 + HOUSE_WINDOW.y1) / 2, fz], [x1 - right, HOUSE_WINDOW.y1 - HOUSE_WINDOW.y0, T], wallC)}
      {box("back", [cx, eaves / 2, zBack + T / 2], [w, eaves, T], wallC)}
      {box("west", [x0 + T / 2, eaves / 2, cz], [T, eaves, d], wallC)}
      {box("east", [x1 - T / 2, eaves / 2, cz], [T, eaves, d], wallC)}
      {/* stone plinth */}
      {box("plinth", [cx, 0.2, cz], [w + 0.12, 0.4, d + 0.12], stoneC)}
      {/* the upstairs room: floor, a warm inside, a lamp */}
      {box("floor", [cx, HOUSE.upstairs - 0.06, cz], [w - 2 * T, 0.12, d - 2 * T], "#6e5240")}
      {box("inside", [cx, HOUSE.upstairs + 1.1, zBack + T + 0.02], [w - 2 * T, 2.2, 0.04], "#e7c99a", { emissive: palette.windowGlow, ei: 0.25 * lit })}
      {box("shade", [wx + 0.9, HOUSE.upstairs + 1.55, zBack + 0.6], [0.3, 0.22, 0.3], "#f3d9a8", { emissive: palette.windowGlow, ei: 1.2 * lit })}
      <pointLight position={[wx + 0.4, HOUSE.upstairs + 1.6, zFront - 0.9]} color={palette.windowGlow} intensity={1.2 + 2.2 * lit} distance={4} decay={2} />
      {/* window frame and curtains */}
      {box("frame-top", [wx, HOUSE_WINDOW.y1 + 0.04, zFront + 0.02], [ww + 0.16, 0.09, 0.1], palette.timber)}
      {box("frame-sill", [wx, HOUSE_WINDOW.y0 - 0.05, zFront + 0.06], [ww + 0.26, 0.09, 0.2], palette.timber)}
      {box("frame-l", [left - 0.04, (HOUSE_WINDOW.y0 + HOUSE_WINDOW.y1) / 2, zFront + 0.02], [0.08, HOUSE_WINDOW.y1 - HOUSE_WINDOW.y0, 0.1], palette.timber)}
      {box("frame-r", [right + 0.04, (HOUSE_WINDOW.y0 + HOUSE_WINDOW.y1) / 2, zFront + 0.02], [0.08, HOUSE_WINDOW.y1 - HOUSE_WINDOW.y0, 0.1], palette.timber)}
      {box("curtain-l", [left + 0.1, (HOUSE_WINDOW.y0 + HOUSE_WINDOW.y1) / 2 + 0.02, zFront - T - 0.04], [0.18, HOUSE_WINDOW.y1 - HOUSE_WINDOW.y0 + 0.05, 0.04], "#a85a4a")}
      {box("curtain-r", [right - 0.1, (HOUSE_WINDOW.y0 + HOUSE_WINDOW.y1) / 2 + 0.02, zFront - T - 0.04], [0.18, HOUSE_WINDOW.y1 - HOUSE_WINDOW.y0 + 0.05, 0.04], "#a85a4a")}
      {/* downstairs: the door and a lit window */}
      {box("door", [HOUSE_DOOR.x, HOUSE_DOOR.height / 2 + 0.25, zFront + 0.03], [HOUSE_DOOR.width, HOUSE_DOOR.height, 0.08], "#3e5a6a")}
      {box("step", [HOUSE_DOOR.x, 0.12, zFront + 0.3], [HOUSE_DOOR.width + 0.3, 0.24, 0.45], stoneC)}
      {box("low-window", [x0 + 0.95, 1.45, zFront + 0.03], [0.75, 0.7, 0.06], palette.windowGlow, { emissive: palette.windowGlow, ei: 1.1 * lit })}
      {box("low-window-frame", [x0 + 0.95, 1.45, zFront + 0.05], [0.85, 0.06, 0.06], palette.timber)}
      {/* roof: two slopes, ridge along x */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[cx, eaves + 0.62, cz + s * (d / 4 + 0.08)]} rotation={[s * -0.72, 0, 0]} castShadow>
          <boxGeometry args={[w + 0.5, 0.14, d / 2 / Math.cos(0.72) + 0.35]} />
          <meshStandardMaterial color="#5f6b70" roughness={0.9} flatShading />
        </mesh>
      ))}
      {[zFront - 0.2, zBack].map((z, i) => (
        <Gable key={i} width={w} height={1.25} position={[cx, eaves, z]} color={wallC} />
      ))}
      {box("chimney", [x1 - 0.5, eaves + 1.3, cz - 0.3], [0.4, 1.1, 0.4], stoneC)}
    </group>
  );
};

// A triangle of wall under each end of the roof.
const Gable: React.FC<{ width: number; height: number; position: Vec3; color: string }> = ({ width, height, position, color }) => {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-width / 2 - 0.02, 0);
    s.lineTo(width / 2 + 0.02, 0);
    s.lineTo(0, height);
    s.closePath();
    return s;
  }, [width, height]);
  return (
    <mesh position={position} castShadow>
      <extrudeGeometry args={[shape, { depth: 0.2, bevelEnabled: false }]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
};

// --- Rowan's boat, the mill, the bench --------------------------------------------------------------------
const Boat: React.FC<P & { frame: number; fps: number }> = ({ frame, fps }) => {
  const t = frame / fps;
  const bob = Math.sin(t * 1.4) * 0.02;
  const roll = Math.sin(t * 1.1) * 0.025;
  const hull = "#3f6e4a"; // Rowan's coat green
  return (
    <group position={[BOAT[0], BOAT[1] + 0.05 + bob, BOAT[2]]} rotation={[0, 0.35, roll]}>
      <mesh position={[0, 0.05, 0]} castShadow>
        <boxGeometry args={[0.9, 0.08, 2.4]} />
        <meshStandardMaterial color="#5a4030" roughness={1} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.47, 0.2, 0]} rotation={[0, 0, s * -0.25]} castShadow>
          <boxGeometry args={[0.07, 0.34, 2.4]} />
          <meshStandardMaterial color={hull} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 0.2, -1.32]} rotation={[Math.PI / 2, 0, Math.PI / 4]} castShadow>
        <coneGeometry args={[0.62, 0.5, 4]} />
        <meshStandardMaterial color={hull} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.22, 0.2]}>
        <boxGeometry args={[0.86, 0.05, 0.3]} />
        <meshStandardMaterial color="#8a6446" />
      </mesh>
      <mesh position={[0.15, 0.27, -0.3]} rotation={[0, 0.1, Math.PI / 2 - 0.05]}>
        <cylinderGeometry args={[0.025, 0.025, 1.8, 5]} />
        <meshStandardMaterial color="#9a7352" />
      </mesh>
    </group>
  );
};

const Mooring: React.FC<P> = () => (
  <group position={[MOORING[0], streamBanks(MOORING[0], MOORING[1]), MOORING[1]]}>
    <mesh position={[0, 0.38, 0]} castShadow>
      <cylinderGeometry args={[0.08, 0.1, 0.85, 7]} />
      <meshStandardMaterial color="#5e4330" roughness={1} />
    </mesh>
    {/* the rope out to the boat */}
    <mesh position={[0.28, 0.24, -0.5]} rotation={[0.9, 0, -0.45]}>
      <cylinderGeometry args={[0.015, 0.015, 1.3, 4]} />
      <meshStandardMaterial color="#c9b48a" />
    </mesh>
  </group>
);

const Mill: React.FC<P & { frame: number; fps: number }> = ({ palette, frame, fps }) => {
  const angle = (frame / fps) * 0.35;
  const [mx, mz] = MILL.at;
  return (
    <group>
      <mesh position={[mx, 1.9, mz]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 3.8, 3.6]} />
        <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
      </mesh>
      <mesh position={[mx, 4.35, mz]} rotation={[0, 0, 0]} castShadow>
        <cylinderGeometry args={[0.001, 2.9, 1.4, 4, 1]} />
        <meshStandardMaterial color={palette.roofDark} roughness={1} flatShading />
      </mesh>
      <mesh position={[mx - 0.9, 1.6, mz + 1.82]}>
        <boxGeometry args={[0.6, 0.7, 0.04]} />
        <meshStandardMaterial color={palette.windowGlow} emissive={palette.windowGlow} emissiveIntensity={0.8 * palette.light.windows} />
      </mesh>
      {/* the wheel, turning slowly in the race */}
      <group position={MILL.wheel} rotation={[0, Math.PI / 2, 0]}>
        <group rotation={[0, 0, -angle]}>
          {[-0.22, 0.22].map((o) => (
            <mesh key={o} position={[0, 0, o]}>
              <torusGeometry args={[1.35, 0.06, 5, 20]} />
              <meshStandardMaterial color="#5e4330" roughness={1} />
            </mesh>
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <group key={i} rotation={[0, 0, (i / 12) * Math.PI * 2]}>
              <mesh position={[0, 0.7, 0]}>
                <boxGeometry args={[0.05, 1.35, 0.05]} />
                <meshStandardMaterial color="#6e5240" />
              </mesh>
              <mesh position={[0, 1.38, 0]}>
                <boxGeometry args={[0.08, 0.3, 0.5]} />
                <meshStandardMaterial color="#7d5a3e" />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

const Bench: React.FC = () => (
  <group position={[BENCH.at[0], streamBanks(BENCH.at[0], BENCH.at[1]), BENCH.at[1]]} rotation={[0, BENCH.heading + Math.PI, 0]}>
    <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.4, 0.06, 0.4]} />
      <meshStandardMaterial color="#8a6446" roughness={0.9} />
    </mesh>
    <mesh position={[0, 0.75, 0.18]} castShadow>
      <boxGeometry args={[1.4, 0.3, 0.05]} />
      <meshStandardMaterial color="#8a6446" roughness={0.9} />
    </mesh>
    {[-0.6, 0.6].map((x) => (
      <mesh key={x} position={[x, 0.22, 0]} castShadow>
        <boxGeometry args={[0.07, 0.45, 0.36]} />
        <meshStandardMaterial color="#4e3a2a" />
      </mesh>
    ))}
  </group>
);

const meadowArea: MeadowArea = { x0: -16, x1: 16, z0: -16, z1: 12 };
const keepOut = (x: number, z: number) =>
  (z < STREAM.near + 0.45 && z > STREAM.far - 0.45) ||
  bridgePathDistance(x, z) < 0.7 ||
  (x > HOUSE.x0 - 0.3 && x < HOUSE.x1 + 0.3 && z < HOUSE.zFront + 0.5 && z > HOUSE.zBack - 0.3) ||
  (Math.abs(x - MILL.at[0]) < 2.6 && Math.abs(z - MILL.at[1]) < 2.2) ||
  noise2(x * 0.5, z * 0.5) > 0.55;

export const BridgeSet: React.FC<SetProps> = ({ palette, frame, fps }) => (
  <>
    <Ground palette={palette} height={streamBanks} pathDistance={bridgePathDistance} />
    <Backdrop palette={palette} />
    <Water palette={palette} frame={frame} fps={fps} />
    <Reeds palette={palette} frame={frame} fps={fps} />
    <Footbridge palette={palette} />
    <MarshHouse palette={palette} />
    <Boat palette={palette} frame={frame} fps={fps} />
    <Mooring palette={palette} />
    <Mill palette={palette} frame={frame} fps={fps} />
    <Bench />
    <Lantern palette={palette} position={[LAMP[0], streamBanks(LAMP[0], LAMP[1]), LAMP[1]]} />
    {WILLOWS.map((w, i) => (
      <Willow key={i} palette={palette} position={[w.at[0], streamBanks(w.at[0], w.at[1]), w.at[1]]} frame={frame} fps={fps} seed={w.seed} scale={w.scale} lean={w.lean} />
    ))}
    <FallingLeaves palette={palette} frame={frame} fps={fps} origin={[WILLOWS[0].at[0], 0, WILLOWS[0].at[1]]} />
    <Meadow palette={palette} frame={frame} fps={fps} area={meadowArea} keepOut={keepOut} height={streamBanks} tuftCount={2000} flowerCount={160} />
    <Motes palette={palette} frame={frame} fps={fps} center={[0, 0.6, -2]} spread={[8, 2.5, 7]} />
  </>
);
