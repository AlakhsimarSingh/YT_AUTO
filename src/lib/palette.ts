// Time-of-day looks. Every colour and light level lives here, so a whole
// scene is re-lit by swapping one object. Per the bible:
//   golden hour = warmth, pretending · blue hour = honesty, longing
//   rain = conflict · lantern-lit night = revelations · dawn = arrivals

export type Palette = {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sun: string;
  sunLight: string;
  skyFill: string;
  groundFill: string;
  fog: string;

  grass: string;
  grassDark: string;
  grassLight: string;
  path: string;
  pathDark: string;

  wall: string;
  wallShade: string;
  timber: string;
  roof: string;
  roofDark: string;
  stone: string;
  door: string;
  windowGlow: string;

  bark: string;
  leaves: string[];

  lanternGlow: string;
  firefly: string;
  smoke: string;

  light: {
    sunDir: [number, number, number];
    sun: number;
    hemi: number;
    ambient: number;
    fill: number;
    fogNear: number;
    fogFar: number;
    windows: number; // window glow multiplier
    lanterns: number; // 0 unlit .. 1 fully lit
    stars: number;
    rain: number; // 0 dry .. 1 downpour
  };
  grade: { saturation: number; contrast: number; brightness: number; bloom: number; vignette: number };
};

const base = {
  wall: "#f3e2c7",
  wallShade: "#e2c9a6",
  timber: "#7a5236",
  roof: "#c4654a",
  roofDark: "#8e4130",
  stone: "#a59a8e",
  door: "#6e4a32",
  bark: "#6d4a33",
  smoke: "#e8ddd2",
  firefly: "#ffe3a3",
};

export const goldenHour: Palette = {
  ...base,
  skyTop: "#5b7fb8",
  skyMid: "#f0a487",
  skyHorizon: "#ffd6a4",
  sun: "#ffdcaa",
  sunLight: "#ffc98a",
  skyFill: "#a9c4ff",
  groundFill: "#c88a5a",
  fog: "#f2c19c",
  grass: "#7fa65a",
  grassDark: "#5d8a45",
  grassLight: "#a8c26a",
  path: "#d8b88a",
  pathDark: "#bf9a6c",
  windowGlow: "#ffb35c",
  leaves: ["#d98a3d", "#e3a64a", "#c4622f", "#a9b45a", "#8fae55"],
  lanternGlow: "#ffcc7a",
  light: { sunDir: [-14, 6.5, -10], sun: 3.2, hemi: 0.85, ambient: 0.18, fill: 0.45, fogNear: 14, fogFar: 75, windows: 1, lanterns: 0.6, stars: 0, rain: 0 },
  grade: { saturation: 0.08, contrast: 0.07, brightness: 0.01, bloom: 0.75, vignette: 0.6 },
};

// Just after sunset: cool, quiet, the windows starting to glow.
export const blueHour: Palette = {
  ...base,
  wall: "#d9d4d6",
  wallShade: "#bfb9c2",
  skyTop: "#1f2c58",
  skyMid: "#4c5f9a",
  skyHorizon: "#e6a58c",
  sun: "#f2a07a",
  sunLight: "#9fb2e6",
  skyFill: "#7f95d6",
  groundFill: "#5a5a7a",
  fog: "#7584ad",
  grass: "#5d7d5c",
  grassDark: "#45604a",
  grassLight: "#7d9a72",
  path: "#a8a0a0",
  pathDark: "#8c8488",
  windowGlow: "#ffb35c",
  leaves: ["#b8783d", "#c48f4a", "#9a5a3a", "#8a9a5a", "#6f8a55"],
  lanternGlow: "#ffc066",
  light: { sunDir: [-16, 2.2, -12], sun: 1.1, hemi: 0.75, ambient: 0.2, fill: 0.35, fogNear: 12, fogFar: 65, windows: 1.6, lanterns: 1, stars: 0.25, rain: 0 },
  grade: { saturation: 0.02, contrast: 0.09, brightness: -0.01, bloom: 1.0, vignette: 0.65 },
};

// Lantern-lit night: moonlight, warm pools of light, stars.
export const night: Palette = {
  ...base,
  wall: "#a9a8b8",
  wallShade: "#8c8aa0",
  roof: "#8a4a4a",
  roofDark: "#5e3036",
  stone: "#7c7a86",
  skyTop: "#070b1e",
  skyMid: "#121a3a",
  skyHorizon: "#2a3560",
  sun: "#c9d6ff",
  sunLight: "#8fa6e0",
  skyFill: "#3c4d8a",
  groundFill: "#262a40",
  fog: "#1c2444",
  grass: "#3a5244",
  grassDark: "#2a3e36",
  grassLight: "#4c6652",
  path: "#7a7480",
  pathDark: "#625c6a",
  windowGlow: "#ffae52",
  leaves: ["#8a5a3a", "#9a6a40", "#7a4a34", "#5a6a4a", "#4a6048"],
  lanternGlow: "#ffbe5c",
  light: { sunDir: [10, 14, -8], sun: 0.55, hemi: 0.45, ambient: 0.12, fill: 0.18, fogNear: 10, fogFar: 55, windows: 2.6, lanterns: 1.4, stars: 1, rain: 0 },
  grade: { saturation: -0.02, contrast: 0.12, brightness: -0.02, bloom: 1.35, vignette: 0.75 },
};

// Overcast and pouring: flat grey light, heavy air, wet ground.
export const rain: Palette = {
  ...base,
  wall: "#cfc8bc",
  wallShade: "#b3ab9f",
  roof: "#9a5444",
  roofDark: "#6e3a30",
  stone: "#8a8580",
  skyTop: "#5c6470",
  skyMid: "#7c848e",
  skyHorizon: "#9aa1a8",
  sun: "#9aa1a8",
  sunLight: "#c4ccd6",
  skyFill: "#9aa4b4",
  groundFill: "#5a5e60",
  fog: "#868e97",
  grass: "#5e7a50",
  grassDark: "#465e3e",
  grassLight: "#748c5e",
  path: "#8a7a66",
  pathDark: "#6e604e",
  windowGlow: "#ffb35c",
  leaves: ["#a8703a", "#b48244", "#8a4e30", "#7a8a4e", "#64804c"],
  lanternGlow: "#ffc878",
  light: { sunDir: [-6, 18, -4], sun: 0.9, hemi: 1.0, ambient: 0.22, fill: 0.25, fogNear: 6, fogFar: 42, windows: 1.4, lanterns: 0.9, stars: 0, rain: 1 },
  grade: { saturation: -0.12, contrast: 0.05, brightness: -0.02, bloom: 0.6, vignette: 0.7 },
};

// First light: pale pink sky, cool shadows, mist sitting in the square.
// Arrivals and new starts.
export const dawn: Palette = {
  ...base,
  wall: "#ece0d6",
  wallShade: "#cfc2c4",
  stone: "#9c96a0",
  skyTop: "#6f86b8",
  skyMid: "#d9a8b4",
  skyHorizon: "#ffd2b8",
  sun: "#ffe0c4",
  sunLight: "#ffd2b6",
  skyFill: "#b4c2e6",
  groundFill: "#8a7c8a",
  fog: "#d8c6cc",
  grass: "#6f9268",
  grassDark: "#53745a",
  grassLight: "#90ae7c",
  path: "#c4b2a6",
  pathDark: "#a6948c",
  windowGlow: "#ffbe74",
  leaves: ["#c98a52", "#d4a062", "#b06a46", "#9aa66a", "#7f9a62"],
  lanternGlow: "#ffd08a",
  light: { sunDir: [16, 3.2, -8], sun: 1.6, hemi: 0.9, ambient: 0.22, fill: 0.4, fogNear: 5, fogFar: 38, windows: 1.2, lanterns: 0.35, stars: 0, rain: 0 },
  grade: { saturation: -0.04, contrast: 0.04, brightness: 0.02, bloom: 0.9, vignette: 0.55 },
};

// The city at night in the rain: no stars, a sky lit orange-grey from below,
// sodium and screen light, haze swallowing the far towers.
export const cityNight: Palette = {
  ...night,
  skyTop: "#0c0f1c",
  skyMid: "#1c2036",
  skyHorizon: "#4a3c4e",
  fog: "#1d2236",
  light: { ...night.light, stars: 0, fogNear: 22, fogFar: 150 },
};

export const palettes = { golden: goldenHour, blue: blueHour, night, rain, dawn, cityNight };
export type TimeOfDay = keyof typeof palettes;
