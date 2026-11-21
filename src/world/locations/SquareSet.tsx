import { useMemo } from "react";
import * as THREE from "three";
import { mulberry32, wobble } from "../../lib/math";
import type { Palette } from "../../lib/palette";
import { ChimneySmoke, FallingLeaves, Motes } from "../Atmosphere";
import { chimneyTop, Cottage, COTTAGE_BASE_H } from "../Cottage";
import { Ground } from "../Ground";
import type { Vec3 } from "../layout";
import { Backdrop, Lantern, Meadow, type MeadowArea } from "../Props";
import { Tree } from "../Tree";
import { SERIF } from "../../lib/fonts";
import { useCanvasTexture } from "./textures";
import {
  bakery,
  bakeryFront,
  benches,
  crates,
  houses,
  laneDistance,
  lampPosts,
  noticeBoard,
  planters,
  PLAZA_R,
  square,
  squareGround,
  squareTrees,
  well,
} from "./square";

type T = { palette: Palette; frame: number; fps: number };


const Plaza: React.FC<{ palette: Palette }> = ({ palette }) => {
  const tex = useCanvasTexture(
    2048,
    2048,
    (g) => {
      const rand = mulberry32(8);
      g.fillStyle = "#8d7f70";
      g.fillRect(0, 0, 2048, 2048);
      // Cobbles in concentric rings around the well.
      const cx = 1024;
      const cy = 1024;
      for (let r = 20; r < 1024; r += 34) {
        const n = Math.floor((2 * Math.PI * r) / 36);
        const off = rand() * 6;
        for (let i = 0; i < n; i++) {
          const a = ((i + off) / n) * Math.PI * 2;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          const l = 150 + rand() * 45;
          const warm = rand() * 18;
          g.fillStyle = `rgb(${l + warm}, ${l - 4 + warm * 0.5}, ${l - 16})`;
          g.save();
          g.translate(x, y);
          g.rotate(a);
          g.beginPath();
          g.roundRect(-14 - rand() * 3, -15, 28 + rand() * 4, 30, 9);
          g.fill();
          g.restore();
        }
      }
    },
    [],
  );
  const curb = useMemo(() => {
    const rand = mulberry32(12);
    const n = 64;
    return Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2, h: 0.08 + rand() * 0.04, l: 0.5 + rand() * 0.1 }));
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <circleGeometry args={[PLAZA_R, 96]} />
        <meshStandardMaterial map={tex} roughness={0.95 - palette.light.rain * 0.6} metalness={palette.light.rain * 0.2} color={palette.light.rain ? "#c8cdd2" : "#ffffff"} />
      </mesh>
      {curb.map((c, i) => (
        <mesh key={i} position={[Math.cos(c.a) * PLAZA_R, c.h / 2, Math.sin(c.a) * PLAZA_R]} rotation={[0, -c.a + Math.PI / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[c.l, c.h, 0.22]} />
          <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
};

// --- the old well ----------------------------------------------------------

const Well: React.FC<{ palette: Palette; frame: number; fps: number }> = ({ palette, frame, fps }) => {
  const stones = useMemo(() => {
    const rand = mulberry32(31);
    return Array.from({ length: 3 * 14 }, (_, i) => {
      const row = Math.floor(i / 14);
      const a = ((i % 14) + (row % 2) * 0.5) * ((Math.PI * 2) / 14);
      return { a, y: 0.13 + row * 0.22, s: 0.9 + rand() * 0.2, c: new THREE.Color(palette.stone).multiplyScalar(0.85 + rand() * 0.3) };
    });
  }, [palette]);
  const swing = wobble(frame / fps, 7) * 0.08;
  const roofH = 2.25;
  return (
    <group position={[well.at[0], 0, well.at[1]]}>
      {stones.map((s, i) => (
        <mesh key={i} position={[Math.cos(s.a) * 0.62, s.y, Math.sin(s.a) * 0.62]} rotation={[0, -s.a, 0]} scale={s.s} castShadow receiveShadow>
          <boxGeometry args={[0.2, 0.2, 0.3]} />
          <meshStandardMaterial color={s.c} roughness={1} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 0.7, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.64, 0.09, 6, 20]} />
        <meshStandardMaterial color={palette.stone} roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.52, 20]} />
        <meshStandardMaterial color="#1d2a2c" roughness={0.15} metalness={0.4} />
      </mesh>
      {/* posts, roof, crank */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.62, 1.35, 0]} castShadow>
          <boxGeometry args={[0.1, 1.5, 0.1]} />
          <meshStandardMaterial color={palette.timber} roughness={0.9} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`r${s}`} position={[0, roofH - 0.15, s * 0.32]} rotation={[s * 0.75, 0, 0]} castShadow>
          <boxGeometry args={[1.7, 0.07, 0.95]} />
          <meshStandardMaterial color={s > 0 ? palette.roof : palette.roofDark} roughness={0.85} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 1.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 1.3, 8]} />
        <meshStandardMaterial color={palette.timber} roughness={0.9} />
      </mesh>
      <group position={[0, 1.6, 0]} rotation={[swing, 0, swing * 0.4]}>
        <mesh position={[0, -0.32, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.64, 4]} />
          <meshStandardMaterial color="#c9b48a" />
        </mesh>
        <mesh position={[0, -0.72, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.1, 0.2, 10]} />
          <meshStandardMaterial color="#7a5638" roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.72, 0]}>
          <torusGeometry args={[0.12, 0.012, 4, 14]} />
          <meshStandardMaterial color="#555" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
};

// --- the Crumb & Kettle ----------------------------------------------------

const Awning: React.FC<{ x: number; width: number; y: number }> = ({ x, width, y }) => {
  const stripes = Math.round(width / 0.22);
  return (
    <group position={[x, y, 0.05]}>
      {Array.from({ length: stripes }, (_, i) => (
        <mesh key={i} position={[-width / 2 + (i + 0.5) * (width / stripes), 0, 0.35]} rotation={[0.55, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[width / stripes + 0.002, 0.03, 0.8]} />
          <meshStandardMaterial color={i % 2 ? "#fbf1e4" : "#d9667f"} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* scalloped valance */}
      {Array.from({ length: stripes }, (_, i) => (
        <mesh key={`v${i}`} position={[-width / 2 + (i + 0.5) * (width / stripes), -0.27, 0.69]} rotation={[0, 0, 0]}>
          <circleGeometry args={[width / stripes / 2, 10, Math.PI, Math.PI]} />
          <meshStandardMaterial color={i % 2 ? "#fbf1e4" : "#d9667f"} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

const BakeryExtras: React.FC<{ palette: Palette }> = ({ palette }) => {
  const front = bakery.depth / 2;
  const sign = useCanvasTexture(
    1024,
    400,
    (g) => {
      g.fillStyle = "#3e2a20";
      g.beginPath();
      g.roundRect(0, 0, 1024, 400, 60);
      g.fill();
      g.strokeStyle = "#e2b84a";
      g.lineWidth = 14;
      g.beginPath();
      g.roundRect(26, 26, 972, 348, 44);
      g.stroke();
      g.fillStyle = "#fbe7c6";
      g.textAlign = "center";
      g.font = `italic 130px ${SERIF}`;
      g.fillText("Crumb & Kettle", 512, 200);
      g.font = `64px ${SERIF}`;
      g.fillStyle = "#e2b84a";
      g.fillText("~ bakery & tea ~", 512, 320);
    },
    [],
  );
  const chalk = useCanvasTexture(
    512,
    640,
    (g) => {
      g.fillStyle = "#2c3230";
      g.fillRect(0, 0, 512, 640);
      g.fillStyle = "#f3efe6";
      g.textAlign = "center";
      g.font = `70px ${SERIF}`;
      g.fillText("Today", 256, 120);
      g.font = `54px ${SERIF}`;
      g.fillText("Honey buns", 256, 250);
      g.fillText("Seed loaf", 256, 340);
      g.fillStyle = "#f6b2c8";
      g.fillText("Festival Pie", 256, 450);
      g.font = `40px ${SERIF}`;
      g.fillStyle = "#f3efe6";
      g.fillText("(cooling on the sill)", 256, 520);
    },
    [],
  );
  const dx = bakery.displayX;
  return (
    <>
      {/* big display window with loaves on shelves */}
      <group position={[dx, COTTAGE_BASE_H + 1.0, front + 0.04]}>
        <mesh>
          <boxGeometry args={[1.7, 1.15, 0.1]} />
          <meshStandardMaterial color={palette.timber} roughness={0.9} />
        </mesh>
        <mesh position={[0, 0, 0.055]}>
          <planeGeometry args={[1.52, 0.98]} />
          <meshStandardMaterial color="#ffc27a" emissive="#ffae55" emissiveIntensity={1.4} roughness={0.3} />
        </mesh>
        {[-0.2, 0.18].map((y, row) =>
          [-0.55, -0.28, 0, 0.28, 0.55].map((x, i) => (
            <mesh key={`${row}${i}`} position={[x, y, 0.07]} scale={[1.4, 0.75, 0.6]}>
              <sphereGeometry args={[0.085, 10, 8]} />
              <meshStandardMaterial color={["#b8743a", "#d39a52", "#a5612e"][(i + row) % 3]} roughness={0.7} />
            </mesh>
          )),
        )}
        {[-0.28, 0.1].map((y) => (
          <mesh key={y} position={[0, y, 0.065]}>
            <boxGeometry args={[1.5, 0.025, 0.04]} />
            <meshStandardMaterial color={palette.timber} />
          </mesh>
        ))}
        <mesh position={[0, 0, 0.09]}>
          <boxGeometry args={[0.04, 0.98, 0.03]} />
          <meshStandardMaterial color={palette.timber} />
        </mesh>
        {/* the sill where the festival pie was cooling: now an empty tin and crumbs */}
        <mesh position={[0, -0.64, 0.2]} castShadow receiveShadow>
          <boxGeometry args={[1.85, 0.08, 0.36]} />
          <meshStandardMaterial color={palette.timber} roughness={0.85} />
        </mesh>
        <group position={[0.15, -0.585, 0.24]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.17, 0.14, 0.04, 20, 1, true]} />
            <meshStandardMaterial color="#c9ccd0" metalness={0.75} roughness={0.3} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.14, 20]} />
            <meshStandardMaterial color="#b7babf" metalness={0.75} roughness={0.35} />
          </mesh>
          {/* The clue: no crumbs, no juice stains. Just a dusting of flour.
              Nothing was ever baked in this tin. */}
          <mesh position={[0, -0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.06, 0.135, 24]} />
            <meshStandardMaterial color="#f4ede2" roughness={1} transparent opacity={0.55} depthWrite={false} />
          </mesh>
          {[
            [0.2, 0.06],
            [0.24, -0.03],
            [-0.21, 0.07],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x, -0.017, z]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.012 + i * 0.004, 10]} />
              <meshStandardMaterial color="#f4ede2" roughness={1} transparent opacity={0.6} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </group>
      <Awning x={0.15} width={3.6} y={COTTAGE_BASE_H + 1.85} />
      {/* hanging sign on an iron bracket */}
      <group position={[bakery.width / 2 - 0.05, COTTAGE_BASE_H + 1.95, front + 0.1]}>
        <mesh position={[0.4, 0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 0.8, 6]} />
          <meshStandardMaterial color="#2a2420" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0.45, -0.1, 0]} castShadow>
          <boxGeometry args={[0.66, 0.27, 0.04]} />
          <meshStandardMaterial color="#3e2a20" roughness={0.8} />
        </mesh>
        {[1, -1].map((s) => (
          <mesh key={s} position={[0.45, -0.1, s * 0.021]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[0.64, 0.25]} />
            <meshStandardMaterial map={sign} roughness={0.7} />
          </mesh>
        ))}
      </group>
      {/* sign over the display window */}
      <mesh position={[-0.35, COTTAGE_BASE_H + 2.32, front + 0.09]}>
        <planeGeometry args={[1.9, 0.74]} />
        <meshStandardMaterial map={sign} roughness={0.7} />
      </mesh>
      {/* chalkboard A-frame by the door */}
      <group position={[bakery.doorX + 0.85, 0, front + 0.75]} rotation={[0, -0.35, 0]}>
        {[1, -1].map((s) => (
          <group key={s} rotation={[s * 0.18, s > 0 ? 0 : Math.PI, 0]}>
            <mesh position={[0, 0.42, 0.06]} castShadow>
              <boxGeometry args={[0.46, 0.82, 0.03]} />
              <meshStandardMaterial color="#7a5638" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.44, 0.077]}>
              <planeGeometry args={[0.38, 0.66]} />
              <meshStandardMaterial map={chalk} roughness={0.95} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
};

// --- smaller props ---------------------------------------------------------

const NoticeBoard: React.FC<{ palette: Palette; y: number }> = ({ palette, y }) => {
  const poster = useCanvasTexture(
    640,
    800,
    (g) => {
      g.fillStyle = "#f4e6c8";
      g.fillRect(0, 0, 640, 800);
      g.strokeStyle = "#b9563f";
      g.lineWidth = 16;
      g.strokeRect(20, 20, 600, 760);
      g.textAlign = "center";
      g.fillStyle = "#7b3b5a";
      g.font = `bold 74px ${SERIF}`;
      g.fillText("HARVEST", 320, 150);
      g.fillText("LANTERN", 320, 235);
      g.fillText("FESTIVAL", 320, 320);
      // a little lantern drawing
      g.fillStyle = "#e9a23b";
      g.beginPath();
      g.roundRect(270, 380, 100, 130, 30);
      g.fill();
      g.fillStyle = "#3e2a20";
      g.fillRect(285, 360, 70, 22);
      g.fillStyle = "#5a3a2a";
      g.font = `italic 58px ${SERIF}`;
      g.fillText("in 6 days!", 320, 600);
      g.font = `36px ${SERIF}`;
      g.fillText("~ Mayor Bramble ~", 320, 700);
    },
    [],
  );
  return (
    <group position={[noticeBoard.at[0], y, noticeBoard.at[1]]} rotation={[0, noticeBoard.rotationY, 0]}>
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.85, 0]} castShadow>
          <boxGeometry args={[0.09, 1.7, 0.09]} />
          <meshStandardMaterial color={palette.timber} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[1.25, 0.95, 0.06]} />
        <meshStandardMaterial color="#8a6a4a" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.7, 0.02]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[1.45, 0.06, 0.3]} />
        <meshStandardMaterial color={palette.roofDark} roughness={0.9} />
      </mesh>
      <mesh position={[-0.12, 1.14, 0.035]} rotation={[0, 0, 0.03]}>
        <planeGeometry args={[0.56, 0.7]} />
        <meshStandardMaterial map={poster} roughness={0.9} />
      </mesh>
      {[
        [0.38, 1.35, -0.08, "#fbf6ea"],
        [0.36, 0.92, 0.06, "#e9f0d8"],
      ].map(([x, yy, r, c], i) => (
        <mesh key={i} position={[x as number, yy as number, 0.035]} rotation={[0, 0, r as number]}>
          <planeGeometry args={[0.3, 0.32]} />
          <meshStandardMaterial color={c as string} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
};

const Bench: React.FC<{ palette: Palette; at: [number, number]; rotationY: number; y: number }> = ({ palette, at, rotationY, y }) => (
  <group position={[at[0], y, at[1]]} rotation={[0, rotationY, 0]}>
    {[-0.08, 0.08].map((z) => (
      <mesh key={z} position={[0, 0.42, z]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 0.05, 0.14]} />
        <meshStandardMaterial color="#9a6b42" roughness={0.9} />
      </mesh>
    ))}
    <mesh position={[0, 0.72, -0.2]} rotation={[-0.2, 0, 0]} castShadow>
      <boxGeometry args={[1.3, 0.22, 0.05]} />
      <meshStandardMaterial color="#9a6b42" roughness={0.9} />
    </mesh>
    {[-0.55, 0.55].map((x) => (
      <mesh key={x} position={[x, 0.2, -0.02]} castShadow>
        <boxGeometry args={[0.07, 0.42, 0.36]} />
        <meshStandardMaterial color={palette.timber} roughness={0.9} />
      </mesh>
    ))}
  </group>
);

const Planter: React.FC<{ at: [number, number]; y: number }> = ({ at, y }) => {
  const blooms = useMemo(() => {
    const rand = mulberry32(Math.round(at[0] * 100));
    return Array.from({ length: 9 }, () => ({ a: rand() * Math.PI * 2, r: rand() * 0.15, h: 0.4 + rand() * 0.12, c: ["#f6b2c8", "#ffd36e", "#e8758a", "#fff1e0"][Math.floor(rand() * 4)] }));
  }, [at]);
  return (
    <group position={[at[0], y, at[1]]}>
      <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.22, 0.34, 14]} />
        <meshStandardMaterial color="#8a5a34" roughness={0.9} />
      </mesh>
      {[0.07, 0.28].map((yy) => (
        <mesh key={yy} position={[0, yy, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.25 - (0.28 - yy) * 0.1, 0.012, 4, 18]} />
          <meshStandardMaterial color="#3a3430" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.36, 0]} scale={[1, 0.5, 1]}>
        <sphereGeometry args={[0.24, 10, 8]} />
        <meshStandardMaterial color="#6f9a4c" roughness={1} flatShading />
      </mesh>
      {blooms.map((b, i) => (
        <mesh key={i} position={[Math.cos(b.a) * b.r, b.h, Math.sin(b.a) * b.r]}>
          <icosahedronGeometry args={[0.05, 0]} />
          <meshStandardMaterial color={b.c} roughness={0.8} flatShading />
        </mesh>
      ))}
    </group>
  );
};

const Crate: React.FC<{ at: [number, number]; s: number; rot: number; y: number }> = ({ at, s, rot, y }) => (
  <group position={[at[0], y + s / 2, at[1]]} rotation={[0, rot, 0]}>
    <mesh castShadow receiveShadow>
      <boxGeometry args={[s, s, s]} />
      <meshStandardMaterial color="#b08850" roughness={0.95} />
    </mesh>
    {[-1, 1].map((k) => (
      <mesh key={k} position={[0, (k * s) / 3, s / 2 + 0.006]}>
        <boxGeometry args={[s, 0.03, 0.012]} />
        <meshStandardMaterial color="#8a6234" />
      </mesh>
    ))}
    {/* apples on top */}
    {[-0.08, 0.06].map((x, i) => (
      <mesh key={i} position={[x * s * 2.5, s / 2 + 0.035, (i - 0.5) * 0.06]}>
        <sphereGeometry args={[0.045, 10, 8]} />
        <meshStandardMaterial color={i ? "#c4402e" : "#9fb84a"} roughness={0.5} />
      </mesh>
    ))}
  </group>
);

// Triangle-flag bunting on a sagging string, swaying in the wind.
const Bunting: React.FC<{ from: Vec3; to: Vec3; sag?: number; frame: number; fps: number; seed?: number }> = ({
  from,
  to,
  sag = 0.45,
  frame,
  fps,
  seed = 1,
}) => {
  const t = frame / fps;
  const colors = ["#d9667f", "#e9a23b", "#fbf1e4", "#6f9a8a", "#c4402e"];
  const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const n = Math.max(4, Math.round(len / 0.32));
  const at = (k: number): Vec3 => [
    from[0] + (to[0] - from[0]) * k,
    from[1] + (to[1] - from[1]) * k - Math.sin(Math.PI * k) * sag,
    from[2] + (to[2] - from[2]) * k,
  ];
  const heading = Math.atan2(to[0] - from[0], to[2] - from[2]);
  const pts = Array.from({ length: 33 }, (_, i) => new THREE.Vector3(...at(i / 32)));
  return (
    <group>
      <mesh>
        <tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 32, 0.008, 4, false]} />
        <meshStandardMaterial color="#e8dcc4" />
      </mesh>
      {Array.from({ length: n }, (_, i) => {
        const k = (i + 0.5) / n;
        const p = at(k);
        const flap = Math.sin(t * 3.1 + i * 0.7 + seed) * 0.25 + wobble(t * 0.8, seed + i) * 0.15;
        return (
          <group key={i} position={p} rotation={[0, heading + Math.PI / 2, 0]}>
            <mesh position={[0, -0.1, 0]} rotation={[flap, 0, Math.PI]} castShadow>
              <coneGeometry args={[0.09, 0.2, 3]} />
              <meshStandardMaterial color={colors[(i + seed) % colors.length]} roughness={0.85} flatShading />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

const meadowArea: MeadowArea = { x0: -16, x1: 16, z0: -14, z1: 16 };
const meadowKeepOut = (x: number, z: number) =>
  Math.hypot(x, z) < PLAZA_R + 0.25 || laneDistance(x, z) < 0.8 || square.obstacles.some((o) => o.kind === "box" && Math.abs(x - o.c[0]) < o.half[0] + 0.2 && Math.abs(z - o.c[1]) < o.half[1] + 0.2);

export const SquareSet: React.FC<T> = ({ palette, frame, fps }) => {
  const g = squareGround;
  const chim = chimneyTop(bakery.width);
  const roofEdge = COTTAGE_BASE_H + 2.0;
  return (
    <>
      <Ground palette={palette} height={g} pathDistance={laneDistance} />
      <Plaza palette={palette} />
      <Backdrop palette={palette} />

      <Cottage
        palette={palette}
        position={bakery.position}
        width={bakery.width}
        depth={bakery.depth}
        windows={[]}
        doorX={bakery.doorX}
        colors={{ wall: "#f6dccb", wallShade: "#ebc7b2", roof: "#b9563f", roofDark: "#8a3d2c", door: "#7b3b5a" }}
      >
        <BakeryExtras palette={palette} />
      </Cottage>
      <ChimneySmoke
        palette={palette}
        frame={frame}
        fps={fps}
        origin={[bakery.position[0] + chim[0], bakery.position[1] + chim[1] + 0.1, bakery.position[2] + chim[2]]}
      />
      {houses.map((h, i) => (
        <Cottage key={i} palette={palette} position={h.position} width={h.width} depth={h.depth} rotationY={h.rotationY} colors={h.colors} windowGlow={2.4} />
      ))}

      <Well palette={palette} frame={frame} fps={fps} />
      <NoticeBoard palette={palette} y={g(...noticeBoard.at)} />
      {benches.map((b, i) => (
        <Bench key={i} palette={palette} at={b.at} rotationY={b.rotationY} y={g(...b.at)} />
      ))}
      {planters.map((p, i) => (
        <Planter key={i} at={p} y={g(...p)} />
      ))}
      {crates.map((c, i) => (
        <Crate key={i} at={c.at} s={c.s} rot={c.rot} y={g(...c.at)} />
      ))}
      {lampPosts.map((p, i) => (
        <Lantern key={i} palette={palette} position={[p[0], g(...p), p[1]]} />
      ))}
      {squareTrees.map((t, i) => (
        <Tree key={i} palette={palette} position={[t.position[0], g(t.position[0], t.position[2]), t.position[2]]} frame={frame} fps={fps} seed={t.seed} scale={t.scale} />
      ))}
      <FallingLeaves palette={palette} frame={frame} fps={fps} origin={squareTrees[0].position} />

      {/* festival bunting: bakery → well → blue house, bakery → east lamp */}
      <Bunting from={[bakery.position[0] - 2.2, roofEdge + 0.3, bakeryFront + 0.1]} to={[well.at[0], 2.15, well.at[1]]} frame={frame} fps={fps} seed={1} />
      <Bunting from={[well.at[0], 2.15, well.at[1]]} to={[-2.6, roofEdge + 0.2, -5.85]} frame={frame} fps={fps} seed={3} />
      <Bunting from={[bakery.position[0] + 2.2, roofEdge + 0.3, bakeryFront + 0.1]} to={[lampPosts[1][0], 1.75, lampPosts[1][1]]} sag={0.3} frame={frame} fps={fps} seed={2} />

      <Meadow palette={palette} frame={frame} fps={fps} area={meadowArea} keepOut={meadowKeepOut} height={g} tuftCount={2200} flowerCount={200} />
      <Motes palette={palette} frame={frame} fps={fps} center={[1, 0, 0]} spread={[12, 3, 10]} />
    </>
  );
};
