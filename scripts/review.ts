// Renders contact sheets for reviewing an episode frame by frame:
//   npm run review -- Ep01-ThirtyDays
// Samples the start, middle and end of every shot (plus anything flagged), 9
// per sheet, into out/review/<episode>-NN.png, labelled with frame, time,
// shot type and the line being spoken. Every sheet gets looked at.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { compileEpisode, sceneAt } from "../src/director/episode";
import { episodes } from "../src/episodes";

const id = process.argv[2] ?? episodes[0].id;
const ep = episodes.find((e) => e.id === id);
if (!ep) throw new Error(`No episode "${id}". Known: ${episodes.map((e) => e.id).join(", ")}`);
const e = compileEpisode(ep);

// Shot boundaries across all scenes, by watching the shot type and camera jump.
const samples: number[] = [];
let start = 0;
for (let f = 1; f <= e.frames; f++) {
  const cut =
    f === e.frames ||
    (() => {
      const a = sceneAt(e, f - 1);
      const b = sceneAt(e, f);
      if (a.index !== b.index) return true;
      const ca = a.c.camera(a.local);
      const cb = b.c.camera(b.local);
      return ca.shot !== cb.shot || Math.hypot(ca.pos[0] - cb.pos[0], ca.pos[1] - cb.pos[1], ca.pos[2] - cb.pos[2]) > 0.5;
    })();
  if (!cut) continue;
  const end = f - 1;
  const len = end - start;
  samples.push(start + Math.min(3, len), ...(len > 40 ? [Math.round((start + end) / 2)] : []), ...(len > 12 ? [end - 2] : []));
  start = f;
}

const label = (f: number) => {
  const { c, local, index } = sceneAt(e, f);
  const cam = c.camera(local);
  const line = e.subtitles.find((s) => f >= s.from && f < s.to);
  return `#${f} ${(f / e.fps).toFixed(1)}s s${index + 1} ${cam.shot}${line ? ` | ${line.speaker.split(" ")[0]}: ${line.text}` : ""}`;
};

const dir = "out/review";
mkdirSync(dir, { recursive: true });
const per = 9;
const sheets = Math.ceil(samples.length / per);
console.log(`${ep.id}: ${samples.length} frames over ${sheets} sheet(s)`);
for (let s = 0; s < sheets; s++) {
  const frames = samples.slice(s * per, s * per + per);
  const props = `${dir}/props-${s}.json`;
  writeFileSync(props, JSON.stringify({ episodeId: ep.id, frames, labels: frames.map(label) }));
  const out = `${dir}/${ep.id}-${String(s + 1).padStart(2, "0")}.png`;
  execFileSync("npx", ["remotion", "still", "ReviewSheet", out, `--props=${props}`, "--frame=0"], { stdio: "ignore", shell: true });
  rmSync(props);
  console.log(`  ${out}`);
}
