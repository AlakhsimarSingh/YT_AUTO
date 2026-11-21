// Prints an episode's line timings and flags frames where the camera's
// subject is hidden, scene by scene.  npx tsx scripts/inspect-shots.ts Ep03-Stolen
import { lineOfSightBlocked } from "../src/director/camera";
import { compileEpisode } from "../src/director/episode";
import { obstacleDistance } from "../src/engine/collision";
import { episodes } from "../src/episodes";

const id = process.argv[2] ?? episodes[0].id;
const ep = episodes.find((e) => e.id === id)!;
const e = compileEpisode(ep);
const t = (f: number) => (f / e.fps).toFixed(2).padStart(6);

console.log(`${ep.id}: ${e.seconds.toFixed(1)}s, ${e.frames} frames, ${e.scenes.length} scene(s)\n\nLines:`);
for (const s of e.subtitles) console.log(`${t(s.from)}-${t(s.to)}  ${s.speaker.padEnd(14)} ${s.text}`);

console.log("\nHidden subject:");
for (const { c, offset } of e.scenes) {
  let run: number | null = null;
  for (let f = 0; f <= c.frames; f++) {
    const hidden = f < c.frames && lineOfSightBlocked(c.camera(f).pos, c.camera(f).focus, c.obstacles);
    if (hidden && run === null) run = f;
    if (!hidden && run !== null) {
      const cam = c.camera(run);
      const near = c.obstacles.filter((o) => obstacleDistance(o, [cam.pos[0], cam.pos[2]]) < 1.2).map((o) => o.name);
      console.log(`${t(run + offset)}-${t(f + offset)}  cam ${cam.pos.map((v) => v.toFixed(2))}  near: ${near.join(", ")}`);
      run = null;
    }
  }
}
