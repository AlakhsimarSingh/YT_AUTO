import { describe, expect, it } from "vitest";
import { cast } from "../src/characters/cast";
import { restPose } from "../src/characters/expressions";
import { checkOverlaps, checkStatic, type SceneActor } from "../src/engine/collision";
import * as lineup from "../src/scenes/castLineup.timeline";
import * as vibeTest from "../src/scenes/vibeTest.timeline";
import { obstacles, type Obstacle } from "../src/world/layout";
import { groundHeight } from "../src/world/terrain";

// Nothing may sink into anything else: actors vs props, actors vs actors,
// feet vs ground, props vs props. Every scene is registered here, and the
// render scripts run this before rendering.
const FPS = 30;
// Each scene lists the props it actually renders.
const scenes: { name: string; duration: number; actors: SceneActor[]; obstacles: Obstacle[] }[] = [
  {
    name: "VibeTest",
    duration: vibeTest.DURATION,
    actors: [{ name: "mira", look: cast.mira, pose: (f) => vibeTest.miraPose(f, FPS) }],
    obstacles,
  },
  {
    name: "CastLineup",
    duration: lineup.DURATION,
    actors: lineup.lineupActors(FPS),
    obstacles: obstacles.filter((o) => o.group === "cottage"),
  },
];

const fmt = (issues: ReturnType<typeof checkOverlaps>) =>
  issues.map((i) => `frame ${i.frame} (+${i.frames - 1}): ${i.kind}: ${i.detail}`).join("\n");

describe("scene overlap QA", () => {
  for (const scene of scenes) {
    it(`${scene.name}: nothing sinks into anything`, () => {
      const issues = checkOverlaps({ actors: scene.actors, obstacles: scene.obstacles, frames: scene.duration, ground: groundHeight });
      expect(issues, fmt(issues)).toEqual([]);
    });
  }
});

describe("overlap checker catches each bug class", () => {
  const at = (x: number, z: number, y = groundHeight(x, z)) => () => restPose({ position: [x, y, z] });

  it("actor walking into the cottage", () => {
    const issues = checkOverlaps({ actors: [{ name: "mira", look: cast.mira, pose: at(0, -4.5) }], obstacles, frames: 1, ground: groundHeight });
    expect(issues.map((i) => i.kind)).toContain("actor-obstacle");
  });

  it("two actors standing inside each other", () => {
    const issues = checkOverlaps({
      actors: [
        { name: "mira", look: cast.mira, pose: at(0, 1) },
        { name: "mayor", look: cast.mayor, pose: at(0.4, 1) },
      ],
      obstacles: [],
      frames: 1,
      ground: groundHeight,
    });
    expect(issues.map((i) => i.kind)).toEqual(["actor-actor"]);
  });

  it("allowed contact (a hug) is not flagged", () => {
    const issues = checkOverlaps({
      actors: [
        { name: "mira", look: cast.mira, pose: at(0, 1) },
        { name: "june", look: cast.june, pose: at(0.4, 1) },
      ],
      obstacles: [],
      frames: 1,
      ground: groundHeight,
      allowContact: [["june", "mira"]],
    });
    expect(issues).toEqual([]);
  });

  it("feet floating or sunk", () => {
    for (const dy of [0.1, -0.1]) {
      const issues = checkOverlaps({
        actors: [{ name: "pip", look: cast.pip, pose: at(0, 1, groundHeight(0, 1) + dy) }],
        obstacles: [],
        frames: 1,
        ground: groundHeight,
      });
      expect(issues.map((i) => i.kind)).toEqual(["ground"]);
    }
  });

  it("props placed on top of each other", () => {
    const issues = checkStatic([
      { name: "cottage", kind: "box", c: [0, -5], half: [2, 1.6] },
      { name: "lantern", kind: "circle", c: [1.9, -3.5], r: 0.1 },
    ]);
    expect(issues.map((i) => i.detail)).toEqual(["cottage overlaps lantern"]);
  });
});
