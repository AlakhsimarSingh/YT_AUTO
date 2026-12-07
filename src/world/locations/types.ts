import type { Extra } from "../../director/extras";
import type { Flock } from "../../director/pigeons";
import type { CameraShot } from "../../engine/Stage";
import type { Vec2 } from "../../lib/geom";
import type { Floor } from "../../audio/sounds";
import type { Ambience } from "../../director/types";
import type { Obstacle } from "../layout";

// A named spot an episode script can refer to: "walk to the well".
// `heading` is the natural way to face when standing there (0 = +z).
export type Mark = { at: Vec2; heading?: number };

// Pure description of a location. The matching set component (rendering)
// lives next to it; scripts, the director and the QA only need this.
export type Location = {
  id: string;
  name: string;
  ground: (x: number, z: number) => number;
  obstacles: Obstacle[];
  marks: Record<string, Mark>;
  cameras: Record<string, CameraShot>;
  // What people walk on, for their footsteps (default: cobbles).
  floor?: Floor;
  // The place's own sound, whatever the time of day (clocks ticking, a stream).
  ambience?: Ambience;
  // Props that can show story writing (a phone on a desk, a notepad), each
  // with a mark of the same name for inserts to frame.
  surfaces?: string[];
  life?: Extra[]; // background villagers going about their day
  flock?: Flock; // pigeons
};
