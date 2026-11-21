import { useMemo } from "react";
import { mulberry32 } from "../../lib/math";
import { ChimneySmoke, FallingLeaves, Motes } from "../Atmosphere";
import { chimneyTop, Cottage } from "../Cottage";
import { Ground } from "../Ground";
import { Backdrop, Fence, Lantern, Meadow, type MeadowArea } from "../Props";
import { groundHeight } from "../terrain";
import { Tree } from "../Tree";
import { NoteSheet } from "../Screens";
import { DOOR_NOTE, gardenFence, gardenScenery, granRose, roses, saleSign, TOBIN_ROSES, tobinHouse } from "./garden";
import type { SetProps } from "./sets";
import { useCanvasTexture } from "./textures";
import { SANS } from "../../lib/fonts";


const SaleSign: React.FC = () => {
  const board = useCanvasTexture(
    512,
    340,
    (g) => {
      g.fillStyle = "#f6f2ea";
      g.fillRect(0, 0, 512, 340);
      g.fillStyle = "#b43a32";
      g.fillRect(0, 0, 512, 150);
      g.fillStyle = "#ffffff";
      g.textAlign = "center";
      g.font = `bold 104px ${SANS}`;
      g.fillText("FOR SALE", 256, 112);
      g.fillStyle = "#3a3a40";
      g.font = `bold 46px ${SANS}`;
      g.fillText("Pemberton & Cole", 256, 222);
      g.font = `36px ${SANS}`;
      g.fillText("estate agents", 256, 280);
    },
    [],
  );
  const [x, z] = saleSign.at;
  return (
    <group position={[x, groundHeight(x, z), z]} rotation={[0, 0.25, saleSign.tilt]}>
      <mesh position={[0, saleSign.stakeTop / 2, 0]} castShadow>
        <boxGeometry args={[0.045, saleSign.stakeTop, 0.045]} />
        <meshStandardMaterial color="#c8b08a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.4, 0.03]} castShadow>
        <boxGeometry args={[0.5, 0.33, 0.015]} />
        <meshStandardMaterial color="#f6f2ea" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.4, 0.039]}>
        <planeGeometry args={[0.48, 0.32]} />
        <meshStandardMaterial map={board} roughness={0.8} />
      </mesh>
    </group>
  );
};

const Roses: React.FC = () => {
  const bushes = useMemo(
    () =>
      [...roses, granRose].map(([x, z], i) => {
        const r = mulberry32(i * 31 + 5);
        return { x, z, blooms: Array.from({ length: 8 }, () => ({ a: r() * Math.PI * 2, h: 0.35 + r() * 0.3, d: 0.12 + r() * 0.16, c: TOBIN_ROSES[Math.floor(r() * 3)] })) };
      }),
    [],
  );
  return (
    <>
      {bushes.map((b, i) => (
        <group key={i} position={[b.x, groundHeight(b.x, b.z), b.z]}>
          <mesh position={[0, 0.3, 0]} scale={[1, 1.1, 1]} castShadow receiveShadow>
            <icosahedronGeometry args={[0.3, 1]} />
            <meshStandardMaterial color="#3f6b3a" roughness={1} flatShading />
          </mesh>
          {b.blooms.map((f, k) => (
            <mesh key={k} position={[Math.cos(f.a) * f.d, f.h, Math.sin(f.a) * f.d]}>
              <icosahedronGeometry args={[0.055, 0]} />
              <meshStandardMaterial color={f.c} roughness={0.7} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
};

const meadowArea: MeadowArea = { x0: -13, x1: 13, z0: -12, z1: 14 };
const keepOut = (x: number, z: number) =>
  gardenScenery.pathDistance(x, z) < 0.75 ||
  (Math.abs(x) < 2.3 && z < -3 && z > -6.8) ||
  (Math.abs(x - tobinHouse.position[0]) < 2.1 && Math.abs(z - tobinHouse.position[2]) < 1.8) ||
  [...roses, granRose].some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 0.35);

export const GardenSet: React.FC<SetProps> = ({ palette, frame, fps, writing }) => {
  const { cottage, trees, lantern, fences } = gardenScenery;
  const doorNote = writing?.("doorNote") ?? null;
  const chim = chimneyTop(cottage.width);
  return (
    <>
      <Ground palette={palette} />
      <Backdrop palette={palette} />
      <Cottage palette={palette} position={cottage.position} width={cottage.width} depth={cottage.depth} />
      <ChimneySmoke palette={palette} frame={frame} fps={fps} origin={[cottage.position[0] + chim[0], cottage.position[1] + chim[1] + 0.1, cottage.position[2] + chim[2]]} />
      <Cottage
        palette={palette}
        position={[tobinHouse.position[0], groundHeight(tobinHouse.position[0], tobinHouse.position[2]), tobinHouse.position[2]]}
        width={tobinHouse.width}
        depth={tobinHouse.depth}
        rotationY={tobinHouse.rotationY}
        windows={[-1.0]}
        doorX={0.7}
        colors={{ wall: "#d9cbb4", wallShade: "#c4b49a", roof: "#6f7a58", roofDark: "#535c42", door: "#3e5a4a" }}
        windowGlow={1.6}
      />
      {trees.map((t, i) => (
        <Tree key={i} palette={palette} position={t.position} frame={frame} fps={fps} seed={t.seed} scale={t.scale} />
      ))}
      <FallingLeaves palette={palette} frame={frame} fps={fps} origin={trees[0].position} />
      <Lantern palette={palette} position={[lantern.position[0], groundHeight(lantern.position[0], lantern.position[2]), lantern.position[2]]} />
      {fences.map(([from, to], i) => (
        <Fence key={i} palette={palette} from={from} to={to} />
      ))}
      <Fence palette={palette} from={gardenFence[0]} to={gardenFence[1]} />
      <SaleSign />
      <Roses />
      {doorNote && "note" in doorNote && (
        <group position={DOOR_NOTE} rotation={[0, 0, 0.06]}>
          <NoteSheet text={doorNote.note} progress={1} size={0.13} />
        </group>
      )}
      <Meadow palette={palette} frame={frame} fps={fps} area={meadowArea} keepOut={keepOut} />
      <Motes palette={palette} frame={frame} fps={fps} center={[1, 0, 1]} spread={[8, 3, 9]} />
    </>
  );
};
