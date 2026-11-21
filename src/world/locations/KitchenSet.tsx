import { useMemo } from "react";
import * as THREE from "three";
import { mulberry32 } from "../../lib/math";
import type { Vec3 } from "../layout";
import { NoteSheet } from "../Screens";
import { TOBIN_ROSES } from "./garden";
import { CLOCK, COUNTER, KETTLE, MY_NOTE, NOTES, ROOM, ROSE_JAR, STAIRS, TABLE, WINDOW } from "./kitchen";
import type { SetProps } from "./sets";
import { drawStickyNote, useCanvasTexture } from "./textures";
import { SERIF } from "../../lib/fonts";

const WALL = "#e8d8c0";
const WALL_LOW = "#c9a98a";
const WOOD = "#8a6440";
const CUPBOARD = "#9fb3a0"; // Gran's sage-green cupboards

const Box: React.FC<{ p: Vec3; s: Vec3; c: string; rough?: number }> = ({ p, s, c, rough = 0.9 }) => (
  <mesh position={p} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={rough} />
  </mesh>
);

const Note: React.FC<{ pos: Vec3; facing: number; text: string; tilt?: number }> = ({ pos, facing, text, tilt = 0.06 }) => {
  const tex = useCanvasTexture(256, 256, (g) => drawStickyNote(g, text), [text]);
  return (
    <mesh position={pos} rotation={[0, facing, tilt]}>
      <planeGeometry args={[0.13, 0.13]} />
      <meshStandardMaterial map={tex} roughness={0.9} side={THREE.DoubleSide} />
    </mesh>
  );
};

const Floor: React.FC = () => {
  const tex = useCanvasTexture(
    1024,
    1024,
    (g) => {
      const r = mulberry32(3);
      for (let i = 0; i < 16; i++) {
        const l = 120 + r() * 30;
        g.fillStyle = `rgb(${l + 20}, ${l - 10}, ${l - 50})`;
        g.fillRect(0, i * 64, 1024, 64);
        g.fillStyle = "rgba(40,24,12,0.5)";
        g.fillRect(0, i * 64, 1024, 3);
        const joint = r() * 1024;
        g.fillRect(joint, i * 64, 3, 64);
      }
    },
    [],
  );
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0 + 2]} />
      <meshStandardMaterial map={tex} roughness={0.75} />
    </mesh>
  );
};

const ClockFace: React.FC = () => {
  // Stopped at 9:40, the day Tobin left.
  const tex = useCanvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = "#f4ead6";
      g.beginPath();
      g.arc(128, 128, 124, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#3a2a20";
      g.lineWidth = 6;
      g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.fillStyle = "#3a2a20";
        g.fillRect(128 + Math.sin(a) * 100 - 3, 128 - Math.cos(a) * 100 - 8, 6, 16);
      }
      const hand = (a: number, len: number, w: number) => {
        g.strokeStyle = "#2a1d18";
        g.lineWidth = w;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(128, 128);
        g.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len);
        g.stroke();
      };
      hand(((9 + 40 / 60) / 12) * Math.PI * 2, 62, 9);
      hand((40 / 60) * Math.PI * 2, 92, 6);
    },
    [],
  );
  return (
    <group position={CLOCK} rotation={[0, -Math.PI / 2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.05, 32]} />
        <meshStandardMaterial color="#6b4a30" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.027]}>
        <circleGeometry args={[0.18, 32]} />
        <meshStandardMaterial map={tex} roughness={0.7} />
      </mesh>
      <ClockKey />
    </group>
  );
};

// Its winding key, hung on a nail under the clock, with a little brass tag
// stamped "T.": somebody has been looking after this clock. Barely a
// centimetre across on screen. Never pointed at.
const ClockKey: React.FC = () => {
  const tag = useCanvasTexture(
    64,
    64,
    (g) => {
      g.fillStyle = "#7d6a40"; // old, dull brass
      g.beginPath();
      g.arc(32, 32, 31, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#4a3c22";
      g.font = `bold 34px ${SERIF}`;
      g.textAlign = "center";
      g.fillText("T.", 33, 44);
    },
    [],
  );
  return (
    <group position={[-0.16, -0.19, 0.0]} rotation={[0, 0, -0.2]}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.04, 6]} />
        <meshStandardMaterial color="#6e5a36" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.043, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.008, 0.002, 5, 12]} />
        <meshStandardMaterial color="#6e5a36" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.009, 0.002]}>
        <circleGeometry args={[0.0085, 14]} />
        <meshStandardMaterial map={tag} metalness={0.3} roughness={0.55} />
      </mesh>
    </group>
  );
};

const Kettle: React.FC = () => (
  <group position={KETTLE}>
    <mesh position={[0, 0.11, 0]} scale={[1, 0.85, 1]} castShadow>
      <sphereGeometry args={[0.11, 18, 14]} />
      <meshStandardMaterial color="#c4402e" roughness={0.35} metalness={0.2} />
    </mesh>
    <mesh position={[0, 0.03, 0]}>
      <cylinderGeometry args={[0.1, 0.09, 0.05, 18]} />
      <meshStandardMaterial color="#c4402e" roughness={0.35} metalness={0.2} />
    </mesh>
    <mesh position={[0, 0.21, 0]}>
      <sphereGeometry args={[0.025, 8, 6]} />
      <meshStandardMaterial color="#2a2420" />
    </mesh>
    <mesh position={[0, 0.2, 0]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.085, 0.012, 6, 16, Math.PI]} />
      <meshStandardMaterial color="#2a2420" />
    </mesh>
    <mesh position={[0.12, 0.12, 0]} rotation={[0, 0, -0.9]}>
      <cylinderGeometry args={[0.012, 0.022, 0.12, 8]} />
      <meshStandardMaterial color="#c4402e" roughness={0.35} />
    </mesh>
  </group>
);

const DustSheet: React.FC<{ at: [number, number]; r: number; h: number }> = ({ at, r, h }) => (
  <group position={[at[0], 0, at[1]]}>
    <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[r * 0.82, r, h, 12, 1]} />
      <meshStandardMaterial color="#ece6dc" roughness={1} flatShading />
    </mesh>
    <mesh position={[0, h, 0]} scale={[1, 0.12, 1]} castShadow>
      <sphereGeometry args={[r * 0.82, 14, 8]} />
      <meshStandardMaterial color="#f2ede4" roughness={1} />
    </mesh>
  </group>
);

const Stairs: React.FC = () => (
  <>
    {Array.from({ length: STAIRS.steps }, (_, i) => {
      const top = (i + 1) * STAIRS.rise;
      const z = STAIRS.zBottom - (i + 0.5) * STAIRS.run;
      return <Box key={i} p={[(STAIRS.x0 + STAIRS.x1) / 2, top / 2, z]} s={[STAIRS.x1 - STAIRS.x0, top, STAIRS.run]} c={i % 2 ? "#7a5634" : "#80593a"} />;
    })}
    {/* newel post at the foot of the stairs, and the banister */}
    <Box p={[STAIRS.x1 - 0.02, 0.55, STAIRS.zBottom]} s={[0.1, 1.1, 0.1]} c="#5a3a24" />
    <Box p={[STAIRS.x1 - 0.02, 1.13, STAIRS.zBottom]} s={[0.14, 0.06, 0.14]} c="#5a3a24" />
    <mesh position={[STAIRS.x1, 1.25, STAIRS.zBottom - 1.2]} rotation={[-Math.atan(STAIRS.rise / STAIRS.run), 0, 0]}>
      <boxGeometry args={[0.05, 0.05, 3.0]} />
      <meshStandardMaterial color="#5a3a24" />
    </mesh>
  </>
);

// A jam jar of cut roses, a few blooms and leaves.
const RoseJar: React.FC = () => (
  <group position={ROSE_JAR}>
    <mesh position={[0, 0.05, 0]}>
      <cylinderGeometry args={[0.035, 0.032, 0.1, 14]} />
      <meshStandardMaterial color="#d8e6e2" transparent opacity={0.45} roughness={0.1} />
    </mesh>
    {[
      [0, 0.17, 0, 0],
      [0.03, 0.15, 0.02, 1],
      [-0.03, 0.155, -0.015, 2],
    ].map(([x, y, z, c], i) => (
      <group key={i}>
        <mesh position={[x * 0.5, (y + 0.05) / 2, z * 0.5]}>
          <cylinderGeometry args={[0.003, 0.003, y - 0.04, 4]} />
          <meshStandardMaterial color="#3f6b3a" />
        </mesh>
        <mesh position={[x, y, z]}>
          <icosahedronGeometry args={[0.03, 0]} />
          <meshStandardMaterial color={TOBIN_ROSES[c]} roughness={0.7} flatShading />
        </mesh>
      </group>
    ))}
  </group>
);

export const KitchenSet: React.FC<SetProps> = ({ palette, writing }) => {
  const mine = writing?.("myNote") ?? null;
  const zBack = ROOM.z0;
  const boxes = useMemo(() => {
    const r = mulberry32(12);
    return Array.from({ length: 3 }, (_, i) => ({ x: 1.8 + i * 0.12, z: 1.4 - i * 0.55, s: 0.38 + r() * 0.1, rot: r() * 0.4 }));
  }, []);
  return (
    <>
      <Floor />
      {/* walls: back (with the window), left, right; ceiling */}
      <Box p={[(ROOM.x0 + WINDOW.x - WINDOW.width / 2) / 2, ROOM.height / 2, zBack - 0.05]} s={[WINDOW.x - WINDOW.width / 2 - ROOM.x0, ROOM.height, 0.1]} c={WALL} />
      <Box p={[(WINDOW.x + WINDOW.width / 2 + ROOM.x1) / 2, ROOM.height / 2, zBack - 0.05]} s={[ROOM.x1 - WINDOW.x - WINDOW.width / 2, ROOM.height, 0.1]} c={WALL} />
      <Box p={[WINDOW.x, WINDOW.y0 / 2, zBack - 0.05]} s={[WINDOW.width, WINDOW.y0, 0.1]} c={WALL} />
      <Box p={[WINDOW.x, (WINDOW.y1 + ROOM.height) / 2, zBack - 0.05]} s={[WINDOW.width, ROOM.height - WINDOW.y1, 0.1]} c={WALL} />
      <Box p={[ROOM.x0 - 0.05, ROOM.height / 2, 0]} s={[0.1, ROOM.height, ROOM.z1 - ROOM.z0 + 0.2]} c={WALL} />
      <Box p={[ROOM.x1 + 0.05, ROOM.height / 2, 0]} s={[0.1, ROOM.height, ROOM.z1 - ROOM.z0 + 0.2]} c={WALL} />
      <Box p={[0, ROOM.height + 0.05, 0]} s={[ROOM.x1 - ROOM.x0 + 0.2, 0.1, ROOM.z1 - ROOM.z0 + 0.2]} c="#d8c8b0" />
      {/* beams and skirting */}
      {[-1.5, 0, 1.5].map((x) => (
        <Box key={x} p={[x, ROOM.height - 0.08, 0]} s={[0.14, 0.14, ROOM.z1 - ROOM.z0]} c="#6b4a30" />
      ))}
      <Box p={[0, 0.06, zBack + 0.01]} s={[ROOM.x1 - ROOM.x0, 0.12, 0.03]} c={WALL_LOW} />
      {/* window frame and the evening outside */}
      <Box p={[WINDOW.x, WINDOW.y0, zBack + 0.02]} s={[WINDOW.width + 0.1, 0.06, 0.2]} c="#f0e6d6" />
      <Box p={[WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, zBack]} s={[0.05, WINDOW.y1 - WINDOW.y0, 0.06]} c="#f0e6d6" />
      <Box p={[WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, zBack]} s={[WINDOW.width, 0.05, 0.06]} c="#f0e6d6" />
      {/* counter, cupboards, hob, sink */}
      <Box p={[(COUNTER.x0 + COUNTER.x1) / 2, COUNTER.height / 2 - 0.02, zBack + COUNTER.depth / 2]} s={[COUNTER.x1 - COUNTER.x0, COUNTER.height - 0.04, COUNTER.depth]} c={CUPBOARD} />
      <Box p={[(COUNTER.x0 + COUNTER.x1) / 2, COUNTER.height - 0.02, zBack + COUNTER.depth / 2 + 0.01]} s={[COUNTER.x1 - COUNTER.x0 + 0.04, 0.05, COUNTER.depth + 0.04]} c="#b89a74" rough={0.6} />
      {[-2.5, -1.8, -1.1, -0.4].map((x) => (
        <Box key={x} p={[x + 0.33, 0.45, zBack + COUNTER.depth + 0.005]} s={[0.62, 0.72, 0.02]} c="#8ea38f" />
      ))}
      {[-2.5, -1.8, -1.1, -0.4].map((x) => (
        <Box key={`u${x}`} p={[x + 0.33, 1.8, zBack + 0.18]} s={[0.66, 0.7, 0.35]} c={CUPBOARD} />
      ))}
      <Box p={[-1.9, COUNTER.height, zBack + 0.3]} s={[0.5, 0.02, 0.4]} c="#9aa4ac" rough={0.3} />
      <Box p={[KETTLE[0], COUNTER.height + 0.005, KETTLE[2]]} s={[0.5, 0.02, 0.45]} c="#2c2a2a" rough={0.5} />
      <Kettle />
      {/* Gran's lamp, still on */}
      <group position={[-2.55, COUNTER.height, zBack + 0.25]}>
        <Box p={[0, 0.15, 0]} s={[0.06, 0.3, 0.06]} c="#c9a46a" />
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.08, 0.15, 0.16, 16, 1, true]} />
          <meshStandardMaterial color="#ffe0b0" emissive="#ffb066" emissiveIntensity={1.6} side={THREE.DoubleSide} />
        </mesh>
        <pointLight position={[0, 0.3, 0.1]} color="#ffb46a" intensity={5} distance={7} decay={1.6} castShadow={false} />
      </group>
      {/* cool light from the window */}
      <spotLight position={[WINDOW.x, 1.7, zBack - 1.2]} color={palette.skyFill} intensity={14} distance={9} angle={0.75} penumbra={0.8} decay={1.4} />
      <pointLight position={[0.5, 2.2, 0.8]} color="#c8d2f0" intensity={1.2} distance={6} decay={1.5} />
      {/* table and chairs under dust sheets */}
      <DustSheet at={TABLE.at} r={0.62} h={0.78} />
      <DustSheet at={[TABLE.at[0] - 0.85, TABLE.at[1] - 0.15]} r={0.25} h={0.95} />
      <Stairs />
      {/* right wall: the stopped clock, a photo, the door */}
      <ClockFace />
      <group position={[ROOM.x1 - 0.03, 1.55, -1.75]} rotation={[0, -Math.PI / 2, 0]}>
        <Box p={[0, 0, 0]} s={[0.36, 0.44, 0.03]} c="#5a3a24" />
        <mesh position={[0, 0, 0.017]}>
          <planeGeometry args={[0.28, 0.36]} />
          <meshStandardMaterial color="#c9b08a" roughness={0.8} />
        </mesh>
      </group>
      <group position={[ROOM.x1 - 0.02, 1.0, 1.25]} rotation={[0, -Math.PI / 2, 0]}>
        <Box p={[0, 0, 0]} s={[0.9, 2.0, 0.04]} c="#5e7a6a" />
        <Box p={[0.32, 0, 0.04]} s={[0.05, 0.05, 0.05]} c="#c9a64a" />
      </group>
      {/* moving boxes: she's packing to sell */}
      {boxes.map((b, i) => (
        <group key={i} position={[b.x, b.s / 2, b.z]} rotation={[0, b.rot, 0]}>
          <Box p={[0, 0, 0]} s={[b.s, b.s, b.s]} c="#c8a070" />
          <Box p={[0, b.s / 2 + 0.002, 0]} s={[b.s, 0.004, 0.06]} c="#a88456" />
        </group>
      ))}
      {/* rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.7, 0.006, 0.2]} receiveShadow>
        <circleGeometry args={[0.9, 32]} />
        <meshStandardMaterial color="#9a5a4a" roughness={1} />
      </mesh>
      {/* Gran's notes */}
      <RoseJar />
      {mine && "note" in mine && (
        <group position={MY_NOTE} rotation={[0, 0, -0.05]}>
          <NoteSheet text={mine.note} progress={1} size={0.13} tally={mine.tally} />
        </group>
      )}
      {Object.values(NOTES).map((n) => (
        <Note key={n.text} pos={n.pos} facing={n.facing} text={n.text} />
      ))}
    </>
  );
};
