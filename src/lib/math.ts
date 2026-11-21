// Deterministic helpers. Every frame must render identically on every run,
// so nothing here touches Math.random() or wall-clock time.

export const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;

// Cheap smooth 1D noise (sum of incommensurate sines). Good enough for
// handheld camera sway, wind gusts and idle motion.
export const wobble = (t: number, seed = 0) =>
  Math.sin(t * 1.13 + seed) * 0.5 +
  Math.sin(t * 2.31 + seed * 1.7) * 0.3 +
  Math.sin(t * 4.17 + seed * 2.9) * 0.2;

// Simple 2D value-ish noise for terrain and color variation.
export const noise2 = (x: number, z: number) =>
  Math.sin(x * 0.35 + Math.cos(z * 0.27) * 1.3) * 0.5 +
  Math.sin(z * 0.41 + Math.sin(x * 0.19) * 1.7) * 0.3 +
  Math.sin((x + z) * 0.93) * 0.2;
