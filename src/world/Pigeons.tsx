import type { PigeonTrack } from "../director/pigeons";

const GREY = "#8d8f98";
const DARK = "#5c5e68";
const NECK = "#6f8a7c"; // the green-purple sheen on a pigeon's neck

// Pigeons drawn from the simulated flock (director/pigeons.ts).
export const Pigeons: React.FC<{ flock: PigeonTrack[]; frame: number }> = ({ flock, frame }) => (
  <>
    {flock.map((p, i) => {
      const s = p.frames[Math.min(p.frames.length - 1, frame)];
      const flap = s.flying ? Math.sin(s.flap) * 0.9 : 0;
      const tilt = s.flying ? -0.2 : s.peck * 0.7;
      return (
        <group key={i} position={s.pos} rotation={[0, s.heading, 0]} scale={0.9}>
          <group rotation={[tilt, 0, 0]} position={[0, 0.07, 0]}>
            <mesh scale={[0.75, 0.7, 1.2]} castShadow>
              <sphereGeometry args={[0.07, 10, 8]} />
              <meshStandardMaterial color={GREY} roughness={0.8} />
            </mesh>
            {/* neck and head */}
            <mesh position={[0, 0.05, 0.06]} scale={[0.8, 1, 0.8]}>
              <sphereGeometry args={[0.04, 8, 6]} />
              <meshStandardMaterial color={NECK} roughness={0.5} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0.085, 0.085]}>
              <sphereGeometry args={[0.03, 8, 6]} />
              <meshStandardMaterial color={DARK} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.08, 0.118]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.008, 0.025, 5]} />
              <meshStandardMaterial color="#d9b28a" />
            </mesh>
            {/* tail */}
            <mesh position={[0, 0.01, -0.09]} rotation={[-0.3, 0, 0]} scale={[1, 0.25, 1]}>
              <coneGeometry args={[0.035, 0.08, 4]} />
              <meshStandardMaterial color={DARK} roughness={0.8} />
            </mesh>
            {/* wings */}
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.04, 0.025, 0]} rotation={[0, 0, side * (0.15 + flap)]}>
                <mesh position={[side * 0.05, 0, -0.01]} scale={[1, 0.18, 1]} castShadow>
                  <sphereGeometry args={[0.055, 8, 6]} />
                  <meshStandardMaterial color={side > 0 ? GREY : DARK} roughness={0.8} />
                </mesh>
              </group>
            ))}
          </group>
          {!s.flying &&
            [-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.018, 0.02, 0.01]}>
                <cylinderGeometry args={[0.005, 0.005, 0.04, 4]} />
                <meshStandardMaterial color="#c4685a" />
              </mesh>
            ))}
        </group>
      );
    })}
  </>
);
