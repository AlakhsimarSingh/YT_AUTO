import { PhoneScreen } from "../../world/Screens";
import type { Shown } from "../../world/writing";
import { PHONE_HOLD } from "../body";
import type { CarryItem } from "../types";
import { GOLD, M } from "./prims";

// A held item, drawn at the hand with its own frame already counter-rotated
// to stay upright (it hangs by gravity whatever the arm is doing).
// `reach` is the hand's height above the ground, so a cane always lands.
// `pour` (0..1) tips a watering can forward; `time` animates the water.
// `screen`: what a phone shows.
export const Carry: React.FC<{ item: CarryItem; reach: number; side: 1 | -1; pour?: number; time?: number; screen?: Shown | null }> = ({
  item,
  reach,
  side,
  pour = 0,
  time = 0,
  screen = null,
}) => {
  switch (item) {
    case "phone":
      // Screen on the back (-z) face, tipped up toward her eyes (see PHONE_HOLD).
      return (
        <group position={PHONE_HOLD.offset} rotation={[PHONE_HOLD.tilt, -PHONE_HOLD.yaw * side, 0, "YXZ"]}>
          <M color="#1a1a1e" rough={0.3} metal={0.3}>
            <boxGeometry args={[0.075, 0.15, 0.012]} />
          </M>
          <group position={[0, 0, -0.0065]} rotation={[0, Math.PI, 0]}>
            <PhoneScreen shown={screen} w={0.066} />
          </group>
        </group>
      );
    case "mallet":
      // Held by the handle, which runs along the forearm; the head sits past the fist.
      return (
        <group rotation={[Math.PI / 2, 0, 0]}>
          <M position={[0, 0.12, 0]} color="#9a7048" rough={0.7}>
            <cylinderGeometry args={[0.014, 0.016, 0.3, 8]} />
          </M>
          {/* head across the handle, striking face pointing down at the stake */}
          <M position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]} color="#6b4a30" rough={0.6}>
            <cylinderGeometry args={[0.045, 0.045, 0.16, 12]} />
          </M>
        </group>
      );
    case "wateringCan":
      return (
        <group position={[0, -0.13, 0.06]} rotation={[pour * 0.75, 0, 0]}>
          <M color="#6f8a8a" rough={0.45} metal={0.5}>
            <cylinderGeometry args={[0.07, 0.08, 0.13, 14]} />
          </M>
          <M position={[0, 0.1, -0.02]} rotation={[0, Math.PI / 2, 0]} color="#5a7272" metal={0.5} rough={0.45}>
            <torusGeometry args={[0.06, 0.01, 5, 12, Math.PI]} />
          </M>
          <M position={[0, 0.02, 0.12]} rotation={[-1.0, 0, 0]} color="#6f8a8a" metal={0.5} rough={0.45}>
            <cylinderGeometry args={[0.012, 0.018, 0.16, 8]} />
          </M>
          <M position={[0, 0.075, 0.185]} rotation={[-1.0, 0, 0]} color="#5a7272" metal={0.5}>
            <cylinderGeometry args={[0.03, 0.02, 0.02, 10]} />
          </M>
          {/* water from the rose when tipped */}
          {pour > 0.5 &&
            Array.from({ length: 10 }, (_, i) => {
              const k = ((time * 1.8 + i / 10) % 1 + 1) % 1;
              return (
                <mesh key={i} position={[(i % 3) * 0.012 - 0.012, 0.075 - k * 0.45, 0.2 + k * 0.08]}>
                  <sphereGeometry args={[0.006, 4, 3]} />
                  <meshStandardMaterial color="#cfe6f2" transparent opacity={0.7} />
                </mesh>
              );
            })}
        </group>
      );
    case "cane": {
      const len = Math.max(0.15, reach - 0.01);
      return (
        <group>
          <M position={[0, -len / 2, 0.02]} color="#6b4428" rough={0.6}>
            <cylinderGeometry args={[0.014, 0.017, len, 8]} />
          </M>
          <M position={[side * -0.03, 0.02, 0.02]} rotation={[0, 0, side > 0 ? 0 : Math.PI]} color="#6b4428" rough={0.6}>
            <torusGeometry args={[0.03, 0.014, 6, 12, Math.PI]} />
          </M>
          <M position={[0, -len + 0.01, 0.02]} color="#2a2420">
            <cylinderGeometry args={[0.019, 0.019, 0.02, 8]} />
          </M>
        </group>
      );
    }
    case "basket":
      return (
        <group>
          <M position={[0, -0.075, 0]} rotation={[0, Math.PI / 2, 0]} color="#8a6234" rough={0.9}>
            <torusGeometry args={[0.078, 0.009, 5, 14, Math.PI]} />
          </M>
          <M position={[0, -0.11, 0]} scale={[0.75, 1, 1]} color="#b08850" rough={0.95} side={2}>
            <cylinderGeometry args={[0.09, 0.07, 0.075, 14, 1, true]} />
          </M>
          {[-0.077, -0.1, -0.124].map((y) => (
            <M key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.75, 1, 1]} color="#8a6234" rough={0.95}>
              <torusGeometry args={[0.09 + (y + 0.077) * 0.4, 0.006, 4, 16]} />
            </M>
          ))}
          <M position={[0, -0.146, 0]} scale={[0.75, 1, 1]} color="#8a6234">
            <cylinderGeometry args={[0.07, 0.07, 0.006, 14]} />
          </M>
          {/* apples and a loaf */}
          {[
            [0.02, 0.03, "#c4402e"],
            [-0.02, -0.03, "#d2552f"],
            [0.025, -0.01, "#9fb84a"],
          ].map(([x, z, c], i) => (
            <M key={i} position={[x as number, -0.072, z as number]} color={c as string} rough={0.5}>
              <sphereGeometry args={[0.027, 10, 8]} />
            </M>
          ))}
          <M position={[-0.025, -0.068, 0.01]} rotation={[0.3, 1.4, 0.2]} scale={[1.6, 0.8, 0.9]} color="#d9a05a" rough={0.8}>
            <sphereGeometry args={[0.03, 10, 8]} />
          </M>
        </group>
      );
    case "lantern":
      return (
        <group>
          <M position={[0, -0.02, 0]} color="#2a2420" metal={0.5} rough={0.4}>
            <torusGeometry args={[0.022, 0.005, 4, 10]} />
          </M>
          <M position={[0, -0.05, 0]} color="#2f2a26" metal={0.5} rough={0.4}>
            <coneGeometry args={[0.048, 0.035, 6]} />
          </M>
          <mesh position={[0, -0.105, 0]}>
            <cylinderGeometry args={[0.034, 0.034, 0.075, 6]} />
            <meshStandardMaterial color="#ffcf7a" emissive="#ffb04a" emissiveIntensity={2.6} roughness={0.2} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <M key={i} position={[Math.sin((i * Math.PI * 2) / 3) * 0.037, -0.105, Math.cos((i * Math.PI * 2) / 3) * 0.037]} color="#2f2a26" metal={0.5}>
              <boxGeometry args={[0.006, 0.08, 0.006]} />
            </M>
          ))}
          <M position={[0, -0.148, 0]} color="#2f2a26" metal={0.5} rough={0.4}>
            <cylinderGeometry args={[0.045, 0.042, 0.014, 6]} />
          </M>
        </group>
      );
    case "suitcase":
      // Hanging from its handle, long way front to back. Battered city luggage.
      return (
        <group position={[0, -0.03, 0]}>
          <M position={[0, 0.0, 0]} rotation={[0, Math.PI / 2, 0]} color="#2a2420" rough={0.5}>
            <torusGeometry args={[0.035, 0.008, 5, 12, Math.PI]} />
          </M>
          <M position={[0, -0.12, 0]} color="#3f5a78" rough={0.55}>
            <boxGeometry args={[0.09, 0.22, 0.28]} />
          </M>
          {[-0.09, 0.09].map((z) => (
            <M key={z} position={[0, -0.12, z]} color="#2f455e" rough={0.5}>
              <boxGeometry args={[0.095, 0.225, 0.02]} />
            </M>
          ))}
          <M position={[0, -0.235, 0.11]} rotation={[0, 0, Math.PI / 2]} color="#1c1a18">
            <cylinderGeometry args={[0.012, 0.012, 0.08, 8]} />
          </M>
        </group>
      );
    case "clipboard":
      return (
        <group position={[0, -0.09, 0.03]} rotation={[0, side * 0.35, side * 0.08]}>
          <M color="#8a5a34" rough={0.7}>
            <boxGeometry args={[0.13, 0.17, 0.01]} />
          </M>
          <M position={[0, -0.008, 0.007]} color="#fbf6ea" rough={0.9}>
            <boxGeometry args={[0.11, 0.14, 0.004]} />
          </M>
          {[0.035, 0.015, -0.005, -0.025, -0.045].map((y, i) => (
            <M key={y} position={[i === 0 ? -0.01 : 0, y, 0.0095]} color={i === 0 ? "#7b3b5a" : "#9a9088"} shadow={false}>
              <boxGeometry args={[i === 0 ? 0.07 : 0.085, 0.006, 0.001]} />
            </M>
          ))}
          <M position={[0, 0.08, 0.01]} color={GOLD} metal={0.7} rough={0.3}>
            <boxGeometry args={[0.05, 0.022, 0.012]} />
          </M>
        </group>
      );
  }
};
