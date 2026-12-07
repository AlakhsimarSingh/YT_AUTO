import type { Palette } from "../../lib/palette";
import type { Shown } from "../writing";
import { BridgeSet } from "./BridgeSet";
import { FlatSet } from "./FlatSet";
import { GardenSet } from "./GardenSet";
import { HillSet } from "./HillSet";
import { KitchenSet } from "./KitchenSet";
import { SquareSet } from "./SquareSet";
import { WorkshopSet } from "./WorkshopSet";

// Rendering for each location id (the data lives in ./<id>.ts).
// `hidden`: set props the script has taken away by now (a phone picked up).
// `writing`: what a surface prop shows now (see Location.surfaces).
// `camera`: where the lens is (weather can follow it).
export type SetProps = {
  palette: Palette;
  frame: number;
  fps: number;
  hidden?: (prop: string) => boolean;
  writing?: (prop: string) => Shown | null;
  camera?: [number, number, number];
};
export const sets: Record<string, React.FC<SetProps>> = {
  square: SquareSet,
  garden: GardenSet,
  kitchen: KitchenSet,
  flat: FlatSet,
  bridge: BridgeSet,
  workshop: WorkshopSet,
  hill: HillSet,
};
