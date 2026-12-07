import { useMemo } from "react";
import * as THREE from "three";
import { mulberry32 } from "../../lib/math";
import type { Vec3 } from "../layout";
import { LetterSheet } from "../Screens";
import type { Shown } from "../writing";
import { BENCH, BENCH_CLOCK, BENCH_LETTER, LONGCASE, SHELVES, SHOP, STOOL, WALL_CLOCKS, WINDOW, type WallClock } from "./workshop";
import type { SetProps } from "./sets";
import { useCanvasTexture } from "./textures";

const WALL = "#d9c4a4";
const WOOD = "#7a5638";
const DARK = "#4e3626";

const Box: React.FC<{ p: Vec3; s: Vec3; c: string; rough?: number; metal?: number }> = ({ p, s, c, rough = 0.9, metal = 0 }) => (
  <mesh position={p} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={rough} metalness={metal} />
  </mesh>
);

// A plain dial: cream face, hour marks, no hands (the hands are 3D, so they can move).
const useDial = (tint: string) =>
  useCanvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = tint;
      g.beginPath();
      g.arc(128, 128, 126, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#2e2218";
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const big = i % 5 === 0;
        g.save();
        g.translate(128 + Math.sin(a) * 108, 128 - Math.cos(a) * 108);
        g.rotate(a);
        g.fillRect(big ? -3 : -1, big ? -10 : -4, big ? 6 : 2, big ? 20 : 8);
        g.restore();
      }
    },
    [tint],
  );

// Hands for a time in seconds since midnight: hour, minute and a ticking second hand.
const Hands: React.FC<{ seconds: number; r: number }> = ({ seconds, r }) => {
  const tick = Math.floor(seconds); // second hands jump, they don't sweep
  const h = ((seconds / 3600) % 12) / 12;
  const m = ((seconds / 60) % 60) / 60;
  const s = (tick % 60) / 60;
  const hand = (turn: number, len: number, w: number, c: string, z: number) => (
    <group rotation={[0, 0, -turn * Math.PI * 2]} position={[0, 0, z]}>
      <mesh position={[0, len / 2, 0]}>
        <boxGeometry args={[w, len, 0.004]} />
        <meshStandardMaterial color={c} roughness={0.5} />
      </mesh>
    </group>
  );
  return (
    <group>
      {hand(h, r * 0.5, r * 0.09, "#1e1610", 0.004)}
      {hand(m, r * 0.78, r * 0.06, "#1e1610", 0.008)}
      {hand(s, r * 0.85, r * 0.025, "#a83a2a", 0.012)}
    </group>
  );
};

const WallClockMesh: React.FC<{ c: WallClock; t: number }> = ({ c, t }) => {
  const dial = useDial(c.kind === "cuckoo" ? "#efe2c4" : "#f4ead6");
  const now = c.startsAt + t * c.rate;
  const r = c.size;
  const z = SHOP.z0 + 0.02;
  const swing = Math.sin(t * Math.PI * c.rate) * 0.22; // one swing a second
  return (
    <group position={[c.at[0], c.at[1], z]}>
      {c.kind === "round" && (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]} castShadow>
          <cylinderGeometry args={[r * 1.12, r * 1.12, 0.06, 28]} />
          <meshStandardMaterial color={c.case} roughness={0.55} metalness={c.case === "#c9a64a" ? 0.6 : 0.1} />
        </mesh>
      )}
      {(c.kind === "square" || c.kind === "arch" || c.kind === "cuckoo") && <Box p={[0, c.kind === "square" ? 0 : -r * 0.35, 0.035]} s={[r * 2.3, c.kind === "square" ? r * 2.3 : r * 3.2, 0.07]} c={c.case} />}
      {c.kind === "arch" && (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, r * 0.7, 0.035]}>
          <cylinderGeometry args={[r * 1.15, r * 1.15, 0.07, 20, 1, false, -Math.PI / 2, Math.PI]} />
          <meshStandardMaterial color={c.case} roughness={0.6} />
        </mesh>
      )}
      {c.kind === "cuckoo" && (
        <>
          {/* a little roof and two pine-cone weights on chains */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * r * 0.62, r * 1.35, 0.06]} rotation={[0, 0, s * -0.65]}>
              <boxGeometry args={[r * 1.55, 0.03, 0.12]} />
              <meshStandardMaterial color="#3a2618" />
            </mesh>
          ))}
          {[-0.35, 0.35].map((x, i) => (
            <group key={x} position={[x * r, -r * 2.1 - (i ? 0.08 : 0), 0.06]}>
              <mesh position={[0, r * 0.7, 0]}>
                <cylinderGeometry args={[0.003, 0.003, r * 1.4, 4]} />
                <meshStandardMaterial color="#b89a5a" metalness={0.5} />
              </mesh>
              <mesh>
                <cylinderGeometry args={[0.025, 0.02, 0.1, 6]} />
                <meshStandardMaterial color="#6a4a2a" />
              </mesh>
            </group>
          ))}
        </>
      )}
      <mesh position={[0, 0, 0.072]}>
        <circleGeometry args={[r, 28]} />
        <meshStandardMaterial map={dial} roughness={0.7} />
      </mesh>
      <group position={[0, 0, 0.074]}>
        <Hands seconds={now} r={r} />
      </group>
      {c.pendulum && (
        <group position={[0, -r * 1.0, 0.06]} rotation={[0, 0, swing]}>
          <mesh position={[0, -r * 0.6, 0]}>
            <boxGeometry args={[0.008, r * 1.2, 0.006]} />
            <meshStandardMaterial color="#c9a64a" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, -r * 1.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[r * 0.22, r * 0.22, 0.01, 16]} />
            <meshStandardMaterial color="#d4b25a" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      )}
    </group>
  );
};

// The grandfather clock in the corner: tall case, glass door, a slow brass pendulum.
const Longcase: React.FC<{ t: number }> = ({ t }) => {
  const dial = useDial("#efe4cc");
  const swing = Math.sin(t * Math.PI) * 0.12; // a seconds pendulum: one swing each way per second
  const [x, , z] = LONGCASE;
  return (
    <group position={[x, 0, z]} rotation={[0, -0.35, 0]}>
      <Box p={[0, 0.25, 0]} s={[0.56, 0.5, 0.4]} c={DARK} />
      <Box p={[0, 1.05, 0]} s={[0.44, 1.1, 0.32]} c={WOOD} />
      <Box p={[0, 1.85, 0]} s={[0.56, 0.55, 0.38]} c={DARK} />
      <Box p={[0, 2.18, 0]} s={[0.6, 0.1, 0.42]} c="#3a2618" />
      {/* glass door on the trunk: the pendulum shows through */}
      <mesh position={[0, 1.05, 0.165]}>
        <planeGeometry args={[0.3, 0.85]} />
        <meshStandardMaterial color="#1e1610" roughness={0.2} />
      </mesh>
      <group position={[0, 1.42, 0.17]} rotation={[0, 0, swing]}>
        <mesh position={[0, -0.32, 0]}>
          <boxGeometry args={[0.012, 0.64, 0.005]} />
          <meshStandardMaterial color="#c9a64a" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.66, 0.004]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.012, 24]} />
          <meshStandardMaterial color="#e0bf62" metalness={0.75} roughness={0.25} emissive="#5a4010" emissiveIntensity={0.2} />
        </mesh>
      </group>
      <mesh position={[0, 1.85, 0.192]}>
        <circleGeometry args={[0.2, 28]} />
        <meshStandardMaterial map={dial} roughness={0.7} />
      </mesh>
      <group position={[0, 1.85, 0.196]}>
        <Hands seconds={4 * 3600 + 15 * 60 + t} r={0.2} />
      </group>
    </group>
  );
};

// Gran's mantel clock (or whatever he's mending), open on the bench: case,
// face lifted off, the movement showing.
const BenchClock: React.FC = () => (
  <group position={BENCH_CLOCK} rotation={[0, 0.35, 0]}>
    <Box p={[0, 0.13, 0]} s={[0.34, 0.26, 0.16]} c="#6b4a30" rough={0.5} />
    <mesh position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.17, 0.17, 0.16, 20, 1, false, -Math.PI / 2, Math.PI]} />
      <meshStandardMaterial color="#6b4a30" roughness={0.5} />
    </mesh>
    {/* the movement: brass wheels, showing where the face should be */}
    {[
      [-0.05, 0.17, 0.05],
      [0.06, 0.2, 0.035],
      [0.02, 0.1, 0.045],
    ].map(([x, y, r], i) => (
      <mesh key={i} position={[x, y, 0.085]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r, r, 0.008, 14]} />
        <meshStandardMaterial color="#d4b25a" metalness={0.75} roughness={0.3} />
      </mesh>
    ))}
    {/* its face, lifted off and laid beside it */}
    <mesh position={[0.3, 0.008, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.12, 24]} />
      <meshStandardMaterial color="#f4ead6" roughness={0.7} />
    </mesh>
  </group>
);

const BenchClutter: React.FC = () => {
  const bits = useMemo(() => {
    const r = mulberry32(8);
    return Array.from({ length: 16 }, () => ({ x: BENCH.x0 + 0.25 + r() * (BENCH.x1 - BENCH.x0 - 0.5), z: SHOP.z0 + 0.15 + r() * 0.45, s: 0.02 + r() * 0.035, brass: r() > 0.4, rot: r() * 3 }));
  }, []);
  const y = BENCH.height;
  return (
    <group>
      {/* little brass wheels and screws */}
      {bits
        .filter((b) => Math.hypot(b.x - BENCH_LETTER[0], b.z - BENCH_LETTER[2]) > 0.2 && Math.hypot(b.x - BENCH_CLOCK[0], b.z - BENCH_CLOCK[2]) > 0.3)
        .map((b, i) => (
          <mesh key={i} position={[b.x, y + 0.004, b.z]} rotation={[0, b.rot, 0]}>
            <cylinderGeometry args={[b.s, b.s, 0.006, b.brass ? 12 : 6]} />
            <meshStandardMaterial color={b.brass ? "#d4b25a" : "#8a8a8a"} metalness={0.7} roughness={0.35} />
          </mesh>
        ))}
      {/* screwdrivers and tweezers in a row */}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[0.15 + i * 0.06, y + 0.015, SHOP.z0 + 0.62]} rotation={[0, 0.08 * i, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.012, 0.012, 0.09, 6]} />
            <meshStandardMaterial color={["#a83a2a", "#2e5a8a", "#e0b84a", "#3a6a3a"][i]} />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.08, 4]} />
            <meshStandardMaterial color="#9a9a9a" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* a magnifier on a stand */}
      <group position={[-2.1, y, SHOP.z0 + 0.3]}>
        <Box p={[0, 0.01, 0]} s={[0.12, 0.02, 0.12]} c="#2a2a2a" />
        <Box p={[0, 0.16, 0]} s={[0.015, 0.3, 0.015]} c="#5a5a5a" metal={0.6} rough={0.4} />
        <mesh position={[0.05, 0.3, 0.06]} rotation={[0.6, 0, 0]}>
          <torusGeometry args={[0.06, 0.008, 6, 20]} />
          <meshStandardMaterial color="#5a5a5a" metalness={0.6} />
        </mesh>
      </group>
    </group>
  );
};

const Lamp: React.FC<{ glow: number }> = ({ glow }) => (
  <group position={[-0.7, BENCH.height, SHOP.z0 + 0.2]}>
    <Box p={[0, 0.015, 0]} s={[0.14, 0.03, 0.14]} c="#2e3a2e" />
    <Box p={[0, 0.25, 0]} s={[0.02, 0.48, 0.02]} c="#2e3a2e" />
    <group position={[0.08, 0.5, 0.12]} rotation={[0.7, 0, 0]}>
      <mesh>
        <coneGeometry args={[0.075, 0.11, 16, 1, true]} />
        <meshStandardMaterial color="#1f3a2c" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.04, 0]}>
        <sphereGeometry args={[0.035, 10, 8]} />
        <meshStandardMaterial color="#fff2d0" emissive="#ffd28a" emissiveIntensity={3 * glow} />
      </mesh>
    </group>
    <spotLight position={[0.08, 0.45, 0.2]} target-position={[-0.2, -0.5, 0.05]} color="#ffcf8a" intensity={3.6 * glow} distance={3} angle={0.75} penumbra={0.7} decay={1.6} />
    <pointLight position={[0.1, 0.4, 0.3]} color="#ffbe78" intensity={1.0 * glow} distance={4} decay={1.6} />
  </group>
);

const Shelves: React.FC = () => {
  const boxes = useMemo(() => {
    const r = mulberry32(21);
    return [0.55, 1.05, 1.55, 2.0].flatMap((y) =>
      Array.from({ length: 5 }, (_, i) => ({ y, z: SHELVES.z0 + 0.25 + i * 0.48 + r() * 0.08, w: 0.2 + r() * 0.16, h: 0.12 + r() * 0.18, c: ["#a88a64", "#6e5240", "#c9b48a", "#8a6a4a", "#5a6a5a"][Math.floor(r() * 5)] })),
    );
  }, []);
  const x = SHELVES.x;
  return (
    <group>
      {[0.5, 1.0, 1.5, 1.95].map((y) => (
        <Box key={y} p={[x, y, (SHELVES.z0 + SHELVES.z1) / 2]} s={[0.36, 0.03, SHELVES.z1 - SHELVES.z0]} c={WOOD} />
      ))}
      {[SHELVES.z0, SHELVES.z1].map((z) => (
        <Box key={z} p={[x, 1.1, z]} s={[0.36, 2.2, 0.04]} c={DARK} />
      ))}
      {boxes.map((b, i) => (
        <Box key={i} p={[x + 0.02, b.y + 0.015 + b.h / 2, b.z]} s={[0.26, b.h, b.w]} c={b.c} />
      ))}
    </group>
  );
};

const Floor: React.FC = () => {
  const tex = useCanvasTexture(
    1024,
    1024,
    (g) => {
      const r = mulberry32(9);
      for (let i = 0; i < 16; i++) {
        const l = 96 + r() * 26;
        g.fillStyle = `rgb(${l + 18}, ${l - 6}, ${l - 40})`;
        g.fillRect(0, i * 64, 1024, 64);
        g.fillStyle = "rgba(30,18,10,0.55)";
        g.fillRect(0, i * 64, 1024, 3);
        g.fillRect(r() * 1024, i * 64, 3, 64);
      }
      // sawdust and brass filings under the bench
      for (let i = 0; i < 400; i++) {
        g.fillStyle = r() > 0.5 ? "rgba(230,200,140,0.35)" : "rgba(200,170,90,0.4)";
        g.fillRect(r() * 600, r() * 200, 3, 2);
      }
    },
    [],
  );
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[SHOP.x1 - SHOP.x0, SHOP.z1 - SHOP.z0 + 2]} />
      <meshStandardMaterial map={tex} roughness={0.8} />
    </mesh>
  );
};

const Letter: React.FC<{ shown: Shown | null }> = ({ shown }) =>
  shown && "letter" in shown ? (
    <group position={BENCH_LETTER} rotation={[-Math.PI / 2, 0, 0.1]}>
      <LetterSheet head={shown.letter.head} body={shown.letter.body} w={0.16} />
    </group>
  ) : null;

export const WorkshopSet: React.FC<SetProps> = ({ palette, frame, fps, writing }) => {
  const t = frame / fps;
  const glow = 0.8 + palette.light.windows * 0.25;
  const { x0, x1, z0, z1, height } = SHOP;
  return (
    <>
      <Floor />
      {/* walls and ceiling, the window cut into the right wall */}
      <Box p={[0, height / 2, z0 - 0.05]} s={[x1 - x0, height, 0.1]} c={WALL} />
      <Box p={[x0 - 0.05, height / 2, 0]} s={[0.1, height, z1 - z0 + 0.2]} c={WALL} />
      <Box p={[x1 + 0.05, height / 2, (z0 + WINDOW.z - WINDOW.width / 2) / 2]} s={[0.1, height, WINDOW.z - WINDOW.width / 2 - z0]} c={WALL} />
      <Box p={[x1 + 0.05, height / 2, (WINDOW.z + WINDOW.width / 2 + z1) / 2]} s={[0.1, height, z1 - WINDOW.z - WINDOW.width / 2]} c={WALL} />
      <Box p={[x1 + 0.05, WINDOW.y0 / 2, WINDOW.z]} s={[0.1, WINDOW.y0, WINDOW.width]} c={WALL} />
      <Box p={[x1 + 0.05, (WINDOW.y1 + height) / 2, WINDOW.z]} s={[0.1, height - WINDOW.y1, WINDOW.width]} c={WALL} />
      <Box p={[0, height + 0.05, 0]} s={[x1 - x0 + 0.2, 0.1, z1 - z0 + 0.2]} c="#cbb592" />
      {[-1.6, 0, 1.6].map((x) => (
        <Box key={x} p={[x, height - 0.08, 0]} s={[0.14, 0.14, z1 - z0]} c={DARK} />
      ))}
      {/* window: frame, and the evening beyond (his roses, out of focus) */}
      <Box p={[x1, WINDOW.y0, WINDOW.z]} s={[0.22, 0.06, WINDOW.width + 0.1]} c="#efe4d0" />
      <Box p={[x1 + 0.02, (WINDOW.y0 + WINDOW.y1) / 2, WINDOW.z]} s={[0.05, WINDOW.y1 - WINDOW.y0, 0.05]} c="#efe4d0" />
      <mesh position={[x1 + 0.7, (WINDOW.y0 + WINDOW.y1) / 2, WINDOW.z]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 1.6]} />
        <meshBasicMaterial color={palette.skyHorizon} />
      </mesh>
      {[-0.3, 0.05, 0.4].map((dz, i) => (
        <mesh key={i} position={[x1 + 0.55, WINDOW.y0 + 0.12, WINDOW.z + dz]}>
          <icosahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color={i === 1 ? "#f2a65a" : "#3f6b3a"} roughness={1} flatShading />
        </mesh>
      ))}
      <spotLight position={[x1 + 1.4, 1.8, WINDOW.z]} target-position={[0, 0.6, -0.6]} color={palette.skyFill} intensity={10} distance={8} angle={0.7} penumbra={0.8} decay={1.4} />
      {/* bench: top, drawers, a pegboard of tools above it */}
      <Box p={[(BENCH.x0 + BENCH.x1) / 2, BENCH.height - 0.03, z0 + BENCH.depth / 2]} s={[BENCH.x1 - BENCH.x0, 0.06, BENCH.depth]} c="#9a7352" rough={0.75} />
      {[-2.3, -1.5, -0.7, 0.1].map((x) => (
        <group key={x}>
          <Box p={[x + 0.3, 0.45, z0 + BENCH.depth / 2]} s={[0.66, 0.84, BENCH.depth - 0.04]} c={WOOD} />
          {[0.25, 0.55].map((y) => (
            <Box key={y} p={[x + 0.3, y, z0 + BENCH.depth + 0.003]} s={[0.5, 0.2, 0.02]} c="#8a6446" />
          ))}
        </group>
      ))}
      <Box p={[(BENCH.x0 + BENCH.x1) / 2, 1.2, z0 + 0.012]} s={[BENCH.x1 - BENCH.x0, 0.42, 0.02]} c="#b89a74" />
      <BenchClutter />
      <BenchClock />
      <Lamp glow={glow} />
      <Letter shown={writing?.("letter") ?? null} />
      {/* the stool */}
      <group position={[STOOL[0], 0, STOOL[1]]}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 0.05, 16]} />
          <meshStandardMaterial color="#8a6446" />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 3) * 0.12, 0.3, Math.sin((i * Math.PI * 2) / 3) * 0.12]} rotation={[Math.sin((i * Math.PI * 2) / 3) * 0.12, 0, -Math.cos((i * Math.PI * 2) / 3) * 0.12]}>
            <cylinderGeometry args={[0.02, 0.025, 0.62, 5]} />
            <meshStandardMaterial color={DARK} />
          </mesh>
        ))}
      </group>
      {WALL_CLOCKS.map((c, i) => (
        <WallClockMesh key={i} c={c} t={t} />
      ))}
      <Longcase t={t} />
      <Shelves />
      {/* a warm room fill, so faces read away from the lamp */}
      <pointLight position={[0.4, 2.1, 0.9]} color="#ffd9b0" intensity={2.2} distance={7} decay={1.5} />
    </>
  );
};
