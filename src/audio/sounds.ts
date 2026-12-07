import type { Ambience, Sfx } from "../director/types";
import type { TimeOfDay } from "../lib/palette";

// Paths of the generated sound files (scripts/audio.ts writes them, the
// episode renderer plays them) and the mix levels.

export const AMBIENCE = "audio/ambience-village.wav";
export const AMBIENCE_EVENING = "audio/ambience-evening.wav";
export const AMBIENCE_RAIN = "audio/ambience-rain.wav";
export const AMBIENCE_CITY_RAIN = "audio/ambience-city-rain.wav"; // rain on a window, a city humming far below
export const AMBIENCE_CLOCKS = "audio/ambience-clocks.wav"; // Tobin's workshop: every clock at its own beat
export const AMBIENCE_STREAM = "audio/ambience-stream.wav"; // the mill stream under the willow bridge
export const ambienceFile = { village: AMBIENCE, evening: AMBIENCE_EVENING, rain: AMBIENCE_RAIN, cityRain: AMBIENCE_CITY_RAIN, clocks: AMBIENCE_CLOCKS, stream: AMBIENCE_STREAM } as const;
// The episode's choice, else the place's own sound (a set full of clocks
// ticks whatever the hour), else the time of day's.
export const ambienceFor = (time: TimeOfDay, override?: Ambience, place?: Ambience) =>
  ambienceFile[override ?? (time === "rain" && place !== "clocks" ? "rain" : place ?? (time === "golden" || time === "dawn" ? "village" : "evening"))];
// What people walk on; each location says which (Location.floor), and its
// footsteps are made for it (scripts/footsteps.ts).
export type Floor = "cobbles" | "path" | "wood" | "carpet";
export const FLOORS: Floor[] = ["cobbles", "path", "wood", "carpet"];
export const STEP_VARIANTS = 6;
export const stepFile = (floor: Floor, i: number) => `audio/steps/${floor}-${i % STEP_VARIANTS}.wav`;
export const scoreFile = (episodeId: string) => `audio/score/${episodeId}.wav`;
export const sfxFile = (name: Sfx) => `audio/sfx-${name}.wav`;
// How long each one sounds (scripts/audio.ts makes them; the dead-air check counts them).
export const SFX_SECONDS: Record<Sfx, number> = { thunk: 0.4, buzz: 1.1, whistle: 3.2, bus: 5.5, whoosh: 1.0, impact: 2.6, sting: 3.6, heartbeat: 8 };
export const FLUTTER_VARIANTS = 3;
export const flutterFile = (i: number) => `audio/flutter-${i % FLUTTER_VARIANTS}.wav`;

// Measured on "Stolen" (now Ep03): peak 0.67 at these x1 levels, so x1.4 lands near -3 dBFS
// peaks: loud enough for phone speakers, no clipping.
const GAIN = 1.35; // "Stolen" with theme + motifs peaked at 0.97 at 1.4
export const MIX = {
  voice: 1.0 * GAIN,
  music: 0.42 * GAIN,
  musicUnderDialogue: 0.2 * GAIN, // the score ducks while someone speaks
  ambience: 0.3 * GAIN,
  steps: 0.28 * GAIN,
  flutter: 0.5 * GAIN,
  sfx: 0.55 * GAIN,
};
