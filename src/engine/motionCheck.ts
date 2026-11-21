// Automated motion QA. Samples an actor on every frame and reports physically
// implausible motion: speed jumps, teleports and heading snaps. Run on every
// actor of every scene before rendering (see tests/).

export type MotionSample = { position: [number, number, number]; heading: number };

export type MotionLimits = {
  maxSpeed: number; // units per second
  maxAccel: number; // units per second^2
  maxTurnRate: number; // radians per second
};

export const defaultLimits: MotionLimits = {
  maxSpeed: 2.5,
  maxAccel: 4,
  maxTurnRate: 7,
};

export type MotionIssue = {
  frame: number;
  kind: "teleport" | "speed-jump" | "heading-snap";
  detail: string;
};

const angleDelta = (a: number, b: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export const checkMotion = (
  sample: (frame: number) => MotionSample,
  frames: number,
  fps: number,
  limits: MotionLimits = defaultLimits,
): MotionIssue[] => {
  const issues: MotionIssue[] = [];
  let prev = sample(0);
  let prevSpeed = 0;

  for (let f = 1; f < frames; f++) {
    const cur = sample(f);
    const dx = cur.position[0] - prev.position[0];
    const dz = cur.position[2] - prev.position[2];
    const speed = Math.hypot(dx, dz) * fps;
    const accel = Math.abs(speed - prevSpeed) * fps;
    const turn = Math.abs(angleDelta(prev.heading, cur.heading)) * fps;

    if (speed > limits.maxSpeed) {
      issues.push({ frame: f, kind: "teleport", detail: `speed ${speed.toFixed(2)} u/s > ${limits.maxSpeed}` });
    }
    if (f > 1 && accel > limits.maxAccel) {
      issues.push({
        frame: f,
        kind: "speed-jump",
        detail: `speed ${prevSpeed.toFixed(2)} → ${speed.toFixed(2)} u/s (accel ${accel.toFixed(1)} > ${limits.maxAccel})`,
      });
    }
    if (turn > limits.maxTurnRate) {
      issues.push({ frame: f, kind: "heading-snap", detail: `turn ${turn.toFixed(1)} rad/s > ${limits.maxTurnRate}` });
    }
    prev = cur;
    prevSpeed = speed;
  }
  return issues;
};
