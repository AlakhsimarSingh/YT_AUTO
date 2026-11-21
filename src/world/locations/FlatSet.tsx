import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mulberry32 } from "../../lib/math";
import type { Vec3 } from "../layout";
import { Rain } from "../Rain";
import { NoteSheet, LetterSheet, PhoneScreen } from "../Screens";
import type { Shown } from "../writing";
import { BED, CITY, DESK, DESK_PROPS, flat, KITCHENETTE, LETTER, ROOM, SEAT, WINDOW } from "./flat";
import type { SetProps } from "./sets";
import { useCanvasTexture } from "./textures";
import { SERIF, SANS } from "../../lib/fonts";


const WALL = "#c9c4c0"; // rental magnolia, gone grey at night
const WOOD = "#6a5444";

const Box: React.FC<{ p: Vec3; s: Vec3; c: string; rough?: number; emissive?: string; glow?: number }> = ({ p, s, c, rough = 0.9, emissive, glow = 0 }) => (
  <mesh position={p} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={rough} emissive={emissive ?? "#000"} emissiveIntensity={glow} />
  </mesh>
);

// --- the city ---------------------------------------------------------------

// Windows on a tower: a grid, some lit warm, some the blue of a screen, most
// dark. One texture per building (seeded), so no two towers match.
const towerTexture = (seed: number, cols: number, rows: number) => {
  const W = 32;
  const H = 40;
  const c = document.createElement("canvas");
  c.width = cols * W;
  c.height = rows * H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1b1e2a";
  g.fillRect(0, 0, c.width, c.height);
  const r = mulberry32(seed);
  const lit = 0.08 + r() * 0.18;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const k = r();
      g.fillStyle = k < lit * 0.75 ? "#ffc27a" : k < lit ? "#a9c4ff" : "#0d1018";
      g.fillRect(x * W + 6, y * H + 10, W - 12, H - 18);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

// Towers across the road and along the cross streets. Kept out of the
// avenue, and out of the line from the aerial camera to her window.
const TOWERS = (() => {
  const r = mulberry32(2024);
  const out: { x: number; z: number; w: number; d: number; h: number; seed: number }[] = [];
  const rows: [number, number][] = [
    [CITY.road.z1 - 1, CITY.road.z1 - 13], // across the avenue
    [CITY.road.z1 - 22, CITY.road.z1 - 34], // the block behind
  ];
  for (const [zNear, zFar] of rows) {
    for (let x = -46; x < 46; ) {
      const w = 7 + r() * 9;
      const d = 7 + r() * (zNear - zFar - 7);
      out.push({ x: x + w / 2, z: zNear - d / 2, w, d, h: 14 + r() * 46, seed: Math.floor(r() * 1e6) });
      x += w + 1 + r() * 3;
    }
  }
  // Her side of the avenue, either side of her building.
  for (const x of [-15, -25, 15.5, 26]) {
    const w = 8 + r() * 3;
    out.push({ x, z: CITY.building.z0 + 7, w, d: 14, h: 22 + r() * 30, seed: Math.floor(r() * 1e6) });
  }
  // The aerial looks down a single line (a push slides along it): no tower
  // may stand in it. Ones in the way are cut down below it, or left out.
  const { pos, look } = flat.cameras.aerial;
  return out.flatMap((tw) => {
    let ceiling = Infinity;
    for (let k = 0; k <= 1; k += 0.01) {
      const x = pos[0] + (look[0] - pos[0]) * k;
      const z = pos[2] + (look[2] - pos[2]) * k;
      if (Math.abs(x - tw.x) < tw.w / 2 + 3 && Math.abs(z - tw.z) < tw.d / 2 + 3) ceiling = Math.min(ceiling, pos[1] + (look[1] - pos[1]) * k - CITY.street - 4);
    }
    const h = Math.min(tw.h, ceiling);
    return h < 8 ? [] : [{ ...tw, h }];
  });
})();

const Tower: React.FC<{ t: (typeof TOWERS)[number] }> = ({ t }) => {
  const tex = useMemo(() => towerTexture(t.seed, Math.round(t.w / 2.4), Math.round(t.h / CITY.floor)), [t]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={[t.x, CITY.street + t.h / 2, t.z]}>
      <boxGeometry args={[t.w, t.h, t.d]} />
      <meshStandardMaterial color="#20242f" roughness={0.8} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={1.1} />
    </mesh>
  );
};

// Her building's front: the same window grid, lined up with her real window
// and cut out where it is, so the camera sees into her room.
const Facade: React.FC = () => {
  const { x0, x1, top } = CITY.building;
  const H = top - CITY.street;
  const px = 40; // canvas px per metre
  const tex = useCanvasTexture(
    (x1 - x0) * px,
    H * px,
    (g) => {
      g.fillStyle = "#2a2d38";
      g.fillRect(0, 0, (x1 - x0) * px, H * px);
      const r = mulberry32(31);
      // Seen from outside, the plane is turned round: x runs right to left.
      const cx = (x: number) => (x1 - x) * px;
      const cy = (y: number) => (top - y) * px;
      for (let floor = Math.floor(CITY.street / CITY.floor); floor * CITY.floor < top - 1; floor++) {
        g.fillStyle = "#3a3e4a";
        g.fillRect(0, cy(floor * CITY.floor + 0.05), (x1 - x0) * px, 0.18 * px); // slab edge
        for (let col = -2; col <= 2; col++) {
          const wx = WINDOW.x + col * 2.4;
          const y0 = floor * CITY.floor + WINDOW.y0;
          const y1 = floor * CITY.floor + WINDOW.y1;
          if (floor === 0 && col === 0) {
            g.clearRect(cx(wx + WINDOW.width / 2), cy(y1), WINDOW.width * px, (y1 - y0) * px); // hers
            continue;
          }
          const k = r();
          g.fillStyle = k < 0.12 ? "#ffc27a" : k < 0.18 ? "#a9c4ff" : "#10131c";
          g.fillRect(cx(wx + WINDOW.width / 2), cy(y1), WINDOW.width * px, (y1 - y0) * px);
        }
      }
    },
    [],
  );
  return (
    <mesh position={[(x0 + x1) / 2, (top + CITY.street) / 2, CITY.building.z0]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[x1 - x0, H]} />
      <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.9} roughness={0.85} alphaTest={0.5} />
    </mesh>
  );
};

// The rest of her building: sides and roof (no front: that's the facade).
const BuildingBody: React.FC = () => {
  const { x0, x1, z0, z1, top } = CITY.building;
  const H = top - CITY.street;
  const tex = useMemo(() => towerTexture(88, Math.round((z1 - z0) / 2.4), Math.round(H / CITY.floor)), [H, z0, z1]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <>
      {[x0, x1].map((x) => (
        <mesh key={x} position={[x, CITY.street + H / 2, (z0 + z1) / 2]} rotation={[0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
          <planeGeometry args={[z1 - z0, H]} />
          <meshStandardMaterial color="#22252f" emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.9} roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[(x0 + x1) / 2, top, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
        <meshStandardMaterial color="#2a2c34" roughness={0.9} />
      </mesh>
    </>
  );
};

// The avenue far below: wet tarmac, streetlights, traffic.
const Street: React.FC<{ t: number }> = ({ t }) => {
  const y = CITY.street;
  const { z0, z1 } = CITY.road;
  const lanes = [
    { z: z0 - 3.5, dir: 1, color: "#ff3a2a", n: 7 }, // tail lights going one way
    { z: z1 + 3.5, dir: -1, color: "#fff2d0", n: 7 }, // headlights coming back
  ];
  return (
    <>
      <mesh position={[0, y, -20]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[220, 160]} />
        <meshStandardMaterial color="#14161c" roughness={0.35} metalness={0.4} />
      </mesh>
      {Array.from({ length: 14 }, (_, i) => {
        const x = -52 + i * 8;
        return (
          <group key={i}>
            {[z0 - 0.6, z1 + 0.6].map((z) => (
              <mesh key={z} position={[x, y + 6, z]}>
                <sphereGeometry args={[0.35, 8, 6]} />
                <meshBasicMaterial color="#ffb45a" />
              </mesh>
            ))}
          </group>
        );
      })}
      {lanes.flatMap((lane, li) =>
        Array.from({ length: lane.n }, (_, i) => {
          const span = 110;
          const x = ((((i * span) / lane.n + li * 7 + t * 9 * lane.dir) % span) + span) % span - span / 2;
          return (
            <group key={`${li}-${i}`} position={[x, y + 0.5, lane.z]}>
              <mesh>
                <boxGeometry args={[3.8, 1.0, 1.7]} />
                <meshStandardMaterial color="#1a1c22" roughness={0.4} />
              </mesh>
              {[-0.6, 0.6].map((dz) => (
                <mesh key={dz} position={[-lane.dir * 1.92, 0.05, dz]}>
                  <sphereGeometry args={[0.16, 6, 5]} />
                  <meshBasicMaterial color={lane.color} />
                </mesh>
              ))}
            </group>
          );
        }),
      )}
    </>
  );
};

const City: React.FC<{ t: number }> = ({ t }) => (
  <>
    <Facade />
    <BuildingBody />
    {TOWERS.map((tw, i) => (
      <Tower key={i} t={tw} />
    ))}
    <Street t={t} />
  </>
);

// Drips and runs on the glass (static: the falling rain outside moves).
const WetGlass: React.FC = () => {
  const tex = useCanvasTexture(
    512,
    512,
    (g) => {
      g.clearRect(0, 0, 512, 512);
      const r = mulberry32(5);
      for (let i = 0; i < 260; i++) {
        const x = r() * 512;
        const y = r() * 512;
        g.fillStyle = `rgba(220,232,255,${0.06 + r() * 0.1})`;
        g.beginPath();
        g.arc(x, y, 0.8 + r() * 1.6, 0, Math.PI * 2);
        g.fill();
        if (r() < 0.18) {
          g.strokeStyle = "rgba(220,232,255,0.045)";
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + (r() - 0.5) * 6, y + 30 + r() * 90);
          g.stroke();
        }
      }
    },
    [],
  );
  return (
    <mesh position={[WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, ROOM.z0 - 0.02]}>
      <planeGeometry args={[WINDOW.width, WINDOW.y1 - WINDOW.y0]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
};

const Laptop: React.FC = () => {
  const screen = useCanvasTexture(
    256,
    160,
    (g) => {
      g.fillStyle = "#e9eef6";
      g.fillRect(0, 0, 256, 160);
      g.fillStyle = "#2f6fd8";
      g.fillRect(0, 0, 256, 14);
      // A slide deck, half finished.
      g.fillStyle = "#ffffff";
      g.fillRect(52, 30, 190, 110);
      g.fillStyle = "#c8d2e2";
      for (let i = 0; i < 5; i++) g.fillRect(8, 22 + i * 26, 36, 20);
      g.fillStyle = "#1f2a44";
      g.fillRect(66, 44, 120, 10);
      g.fillStyle = "#9aa6bc";
      for (let i = 0; i < 4; i++) g.fillRect(66, 66 + i * 14, 150 - i * 22, 6);
    },
    [],
  );
  const [x, y, z] = DESK_PROPS.laptop;
  return (
    <group position={[x, y, z]}>
      <Box p={[0, 0.01, 0.02]} s={[0.36, 0.02, 0.24]} c="#8e939a" rough={0.4} />
      <group position={[0, 0.02, -0.1]} rotation={[-0.32, 0, 0]}>
        <Box p={[0, 0.12, 0]} s={[0.36, 0.24, 0.012]} c="#7d828a" rough={0.4} />
        <mesh position={[0, 0.12, 0.007]}>
          <planeGeometry args={[0.33, 0.21]} />
          <meshStandardMaterial map={screen} emissive="#ffffff" emissiveMap={screen} emissiveIntensity={0.9} roughness={0.4} />
        </mesh>
      </group>
      {/* the screen's glow, from the screen: a light out in front of it puts a hot spot on her face */}
      <pointLight position={[0, 0.16, 0.02]} color="#a9c2ff" intensity={0.3} distance={1.4} decay={1.6} />
    </group>
  );
};

// Bills, and one thick cream envelope that's different.
const Envelopes: React.FC = () => {
  const notice = useCanvasTexture(
    256,
    160,
    (g) => {
      g.fillStyle = "#f2f0ea";
      g.fillRect(0, 0, 256, 160);
      g.fillStyle = "#c22a2a";
      g.font = `bold 30px ${SANS}`;
      g.textAlign = "center";
      g.fillText("FINAL NOTICE", 128, 92);
      g.strokeStyle = "#c22a2a";
      g.lineWidth = 4;
      g.strokeRect(14, 58, 228, 46);
    },
    [],
  );
  const solicitor = useCanvasTexture(
    256,
    160,
    (g) => {
      g.fillStyle = "#efe4c8";
      g.fillRect(0, 0, 256, 160);
      g.fillStyle = "#4a3c28";
      g.font = `italic 20px ${SERIF}`;
      g.textAlign = "center";
      g.fillText("Hart & Lowe, Solicitors", 128, 70);
      g.font = `16px ${SERIF}`;
      g.fillText("Re: the estate of Mrs Ellen Lane", 128, 100);
    },
    [],
  );
  const [x, y, z] = DESK_PROPS.envelopes;
  const r = mulberry32(19);
  const pile = Array.from({ length: 5 }, (_, i) => ({ dx: (r() - 0.5) * 0.04, dz: (r() - 0.5) * 0.04, rot: (r() - 0.5) * 0.5, i }));
  return (
    <group position={[x, y, z]}>
      {pile.map((e) => (
        <group key={e.i} position={[e.dx, 0.004 + e.i * 0.006, e.dz]} rotation={[0, e.rot, 0]}>
          <Box p={[0, 0, 0]} s={[0.22, 0.004, 0.13]} c="#f2f0ea" />
          <mesh position={[0, 0.0025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.22, 0.13]} />
            <meshStandardMaterial map={notice} roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* the cream one, on top and squared up, the only one not torn open */}
      <group position={[-0.07, 0.04, 0.1]} rotation={[0, 0.12, 0]}>
        <Box p={[0, 0, 0]} s={[0.24, 0.008, 0.15]} c="#efe4c8" />
        <mesh position={[0, 0.0045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.24, 0.15]} />
          <meshStandardMaterial map={solicitor} roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
};

const Lamp: React.FC = () => (
  <group position={DESK_PROPS.lamp}>
    <Box p={[0, 0.01, 0]} s={[0.12, 0.02, 0.12]} c="#2a2a2e" rough={0.4} />
    <Box p={[0, 0.17, 0]} s={[0.02, 0.32, 0.02]} c="#2a2a2e" rough={0.4} />
    <mesh position={[0.04, 0.33, 0.04]} rotation={[0.5, 0, -0.4]}>
      <coneGeometry args={[0.07, 0.1, 16, 1, true]} />
      <meshStandardMaterial color="#2a2a2e" emissive="#ffcf8a" emissiveIntensity={0.25} side={THREE.DoubleSide} />
    </mesh>
    <pointLight position={[0.06, 0.28, 0.12]} color="#ffbe78" intensity={1.6} distance={4.5} decay={1.6} />
  </group>
);

// Face down on the desk it's dark; a message lights it up.
const Phone: React.FC<{ shown: Shown | null }> = ({ shown }) => (
  <group position={DESK_PROPS.phone} rotation={[0, 0.3, 0]}>
    <Box p={[0, 0.005, 0]} s={[0.07, 0.01, 0.14]} c="#1a1a1e" rough={0.3} />
    <group position={[0, 0.0105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {shown ? (
        <>
          <PhoneScreen shown={shown} w={0.062} />
          <pointLight position={[0, 0, 0.12]} color="#b8ccff" intensity={0.5} distance={0.9} decay={1.6} />
        </>
      ) : (
        <mesh>
          <planeGeometry args={[0.062, 0.124]} />
          <meshStandardMaterial color="#0c0d12" roughness={0.25} />
        </mesh>
      )}
    </group>
  </group>
);

// The sticky pad, with a pen beside it. Its top sheet takes a note.
const Pad: React.FC<{ shown: Shown | null }> = ({ shown }) => (
  <group position={DESK_PROPS.pad} rotation={[0, -0.2, 0]}>
    <Box p={[0, 0.012, 0]} s={[0.09, 0.024, 0.09]} c="#f7e27a" />
    <group position={[0, 0.0245, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <NoteSheet text={shown && "note" in shown ? shown.note : null} progress={shown?.progress ?? 0} size={0.09} />
    </group>
    <Box p={[0.08, 0.004, 0.02]} s={[0.12, 0.008, 0.01]} c="#2a3a6b" rough={0.4} />
  </group>
);

// The solicitor's letter, opened and put down in front of her.
const Letter: React.FC<{ shown: Shown | null }> = ({ shown }) =>
  shown && "letter" in shown ? (
    <group position={[LETTER.at[0], LETTER.at[1] + 0.002, LETTER.at[2]]} rotation={[-Math.PI / 2, 0, 0.12]}>
      <LetterSheet head={shown.letter.head} body={shown.letter.body} w={LETTER.w} />
    </group>
  ) : null;

// Outside the window only: a fixed box of rain, beyond the camera that
// films through the glass (drops right at a lens read as white bars; from
// out there, the drips on the pane do the job).
const RAIN_BOX: Vec3 = [4.5, 3.6, 2.0];
const RAIN_AT: Vec3 = [WINDOW.x, 0, ROOM.z0 - 2.4];

// Out in the city (the aerial) the rain falls around the lens; at the
// window, only in the fixed box beyond the glass.
const outdoors = (camera?: Vec3) => !!camera && Math.hypot(camera[0] - WINDOW.x, camera[1] - 1.5, camera[2] - ROOM.z0) > 8;

export const FlatSet: React.FC<SetProps> = ({ palette, frame, fps, hidden, writing, camera }) => {
  const gone = (p: string) => hidden?.(p) ?? false;
  const shown = (p: string) => writing?.(p) ?? null;
  const zBack = ROOM.z0;
  const mugs = useMemo(() => [0, 1, 2].map((i) => ({ x: KITCHENETTE.x0 + 0.2, z: 0.2 + i * 0.16 })), []);
  return (
    <>
      {/* floor: cheap grey carpet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (ROOM.z0 + ROOM.z1) / 2]} receiveShadow>
        <planeGeometry args={[ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0 + 1]} />
        <meshStandardMaterial color="#5e5a5c" roughness={1} />
      </mesh>
      {/* back wall around the big window; side walls; ceiling */}
      <Box p={[(ROOM.x0 + WINDOW.x - WINDOW.width / 2) / 2, ROOM.height / 2, zBack - 0.05]} s={[WINDOW.x - WINDOW.width / 2 - ROOM.x0, ROOM.height, 0.1]} c={WALL} />
      <Box p={[(WINDOW.x + WINDOW.width / 2 + ROOM.x1) / 2, ROOM.height / 2, zBack - 0.05]} s={[ROOM.x1 - WINDOW.x - WINDOW.width / 2, ROOM.height, 0.1]} c={WALL} />
      <Box p={[WINDOW.x, WINDOW.y0 / 2, zBack - 0.05]} s={[WINDOW.width, WINDOW.y0, 0.1]} c={WALL} />
      <Box p={[WINDOW.x, (WINDOW.y1 + ROOM.height) / 2, zBack - 0.05]} s={[WINDOW.width, ROOM.height - WINDOW.y1, 0.1]} c={WALL} />
      <Box p={[ROOM.x0 - 0.05, ROOM.height / 2, 0.3]} s={[0.1, ROOM.height, ROOM.z1 - ROOM.z0 + 0.2]} c={WALL} />
      <Box p={[ROOM.x1 + 0.05, ROOM.height / 2, 0.3]} s={[0.1, ROOM.height, ROOM.z1 - ROOM.z0 + 0.2]} c={WALL} />
      <Box p={[0, ROOM.height + 0.05, 0.3]} s={[ROOM.x1 - ROOM.x0 + 0.2, 0.1, ROOM.z1 - ROOM.z0 + 0.2]} c="#b8b4b2" />
      {/* window frame */}
      <Box p={[WINDOW.x, WINDOW.y0, zBack + 0.04]} s={[WINDOW.width + 0.08, 0.05, 0.16]} c="#e6e4e0" />
      <Box p={[WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, zBack - 0.02]} s={[0.04, WINDOW.y1 - WINDOW.y0, 0.05]} c="#e6e4e0" />
      <Box p={[WINDOW.x, WINDOW.y1, zBack - 0.02]} s={[WINDOW.width + 0.08, 0.05, 0.05]} c="#e6e4e0" />
      <WetGlass />
      <City t={frame / fps} />
      {outdoors(camera) ? (
        <Rain frame={frame} fps={fps} around={camera!} amount={1} base={camera![1] - 4.5} />
      ) : (
        <Rain frame={frame} fps={fps} around={RAIN_AT} amount={0.16} box={RAIN_BOX} />
      )}
      {/* cold city light through the glass */}
      <spotLight position={[WINDOW.x, 2.0, zBack - 1.4]} color={palette.skyFill} intensity={4.5} distance={8} angle={0.8} penumbra={0.9} decay={1.4} />
      <pointLight position={[0, 2.2, 1.2]} color="#9aa8d0" intensity={1.1} distance={5} decay={1.5} />
      {/* desk and stool */}
      <Box p={[(DESK.x0 + DESK.x1) / 2, DESK.height - 0.02, (DESK.z0 + DESK.z1) / 2]} s={[DESK.x1 - DESK.x0, 0.04, DESK.z1 - DESK.z0]} c={WOOD} rough={0.6} />
      {[DESK.x0 + 0.04, DESK.x1 - 0.04].map((x) =>
        [DESK.z0 + 0.04, DESK.z1 - 0.04].map((z) => <Box key={`${x}${z}`} p={[x, (DESK.height - 0.04) / 2, z]} s={[0.04, DESK.height - 0.04, 0.04]} c="#3a3a3e" rough={0.4} />),
      )}
      <group position={[SEAT.at[0], 0, SEAT.at[1]]}>
        <mesh position={[0, SEAT.height - 0.03, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.17, 0.05, 20]} />
          <meshStandardMaterial color="#2c2c30" roughness={0.6} />
        </mesh>
        <Box p={[0, (SEAT.height - 0.05) / 2, 0]} s={[0.04, SEAT.height - 0.05, 0.04]} c="#3a3a3e" rough={0.4} />
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.03, 5]} />
          <meshStandardMaterial color="#2c2c30" roughness={0.5} />
        </mesh>
      </group>
      <Laptop />
      <Lamp />
      {!gone("phone") && <Phone shown={shown("phone")} />}
      <Envelopes />
      <Pad shown={shown("pad")} />
      <Letter shown={shown("letter")} />
      {/* a mug gone cold, a takeaway box */}
      <mesh position={[-0.05, DESK.height + 0.045, -1.42]}>
        <cylinderGeometry args={[0.035, 0.032, 0.09, 14]} />
        <meshStandardMaterial color="#e8e2d6" roughness={0.5} />
      </mesh>
      <Box p={[0.92, DESK.height + 0.04, -1.45]} s={[0.14, 0.08, 0.12]} c="#e6dccb" />
      {/* the bed, unmade */}
      <Box p={[(BED.x0 + BED.x1) / 2, 0.15, (BED.z0 + BED.z1) / 2]} s={[BED.x1 - BED.x0, 0.3, BED.z1 - BED.z0]} c="#4a4048" />
      <Box p={[(BED.x0 + BED.x1) / 2, 0.38, (BED.z0 + BED.z1) / 2 + 0.2]} s={[BED.x1 - BED.x0 - 0.04, 0.16, BED.z1 - BED.z0 - 0.5]} c="#8a94aa" />
      <Box p={[(BED.x0 + BED.x1) / 2, 0.42, BED.z1 - 0.2]} s={[0.6, 0.1, 0.3]} c="#d8d4ce" />
      {/* kitchenette: counter, kettle, dishes */}
      <Box p={[(KITCHENETTE.x0 + KITCHENETTE.x1) / 2, KITCHENETTE.height / 2, (KITCHENETTE.z0 + KITCHENETTE.z1) / 2]} s={[KITCHENETTE.x1 - KITCHENETTE.x0, KITCHENETTE.height, KITCHENETTE.z1 - KITCHENETTE.z0]} c="#d6d2cc" />
      <Box p={[(KITCHENETTE.x0 + KITCHENETTE.x1) / 2, KITCHENETTE.height + 0.015, (KITCHENETTE.z0 + KITCHENETTE.z1) / 2]} s={[KITCHENETTE.x1 - KITCHENETTE.x0 + 0.02, 0.03, KITCHENETTE.z1 - KITCHENETTE.z0 + 0.02]} c="#3a3a40" rough={0.5} />
      {mugs.map((m, i) => (
        <mesh key={i} position={[m.x, KITCHENETTE.height + 0.07, m.z]}>
          <cylinderGeometry args={[0.035, 0.032, 0.09, 12]} />
          <meshStandardMaterial color={i === 1 ? "#5a6e8a" : "#e8e2d6"} roughness={0.5} />
        </mesh>
      ))}
      {/* a coat on the door, a work lanyard hanging off it */}
      <group position={[ROOM.x1 - 0.03, 0, 1.95]} rotation={[0, -Math.PI / 2, 0]}>
        <Box p={[0, 1.0, 0]} s={[0.85, 2.0, 0.04]} c="#7a6a5c" />
        <Box p={[0.3, 1.0, 0.04]} s={[0.05, 0.05, 0.05]} c="#b8b0a0" />
        <Box p={[-0.15, 1.45, 0.08]} s={[0.36, 0.6, 0.08]} c="#3c3a48" />
      </group>
    </>
  );
};
