// How long does one episode take on this machine?   npm run pipeline:bench
// Renders 150 frames of a real episode and records three voice lines, then
// scales up to a typical episode (60 s, 1,800 frames, 35 lines) and says
// how many episodes a week the machine can make. Results: pipeline/state/bench.json.

import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import os from "node:os";

const FRAMES = 150;
const EPISODE = { frames: 1800, lines: 35 };
const PYTHON = `tools/tts/.venv/${process.platform === "win32" ? "Scripts/python.exe" : "bin/python"}`;

const timed = (what: string, cmd: string, args: string[], opts: { cwd?: string } = {}) => {
  console.log(`\n${what}...`);
  const t0 = performance.now();
  // A shell only for npx (a .cmd on Windows); Python runs directly, so a path with spaces is fine.
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: cmd === "npx" && process.platform === "win32", ...opts });
  if (r.status !== 0) throw new Error(`${what} failed`);
  return (performance.now() - t0) / 1000;
};

const main = () => {
  mkdirSync("pipeline/state/bench", { recursive: true });
  const render = timed(`Rendering ${FRAMES} frames`, "npx", ["remotion", "render", "Ep02-Notes", "pipeline/state/bench/bench.mp4", `--frames=0-${FRAMES - 1}`, "--log=error"]);

  const lines = ["Mugs. Not the blue one.", "She never let me use the blue one.", "You never once asked me to stay. You just left notes."];
  const job = lines.map((text, i) => ({
    segments: [{ text, pause_after: 0 }],
    ref: resolve("tools/tts/refs/mira-af_heart.wav"),
    exaggeration: 0.65,
    cfg_weight: 0.45,
    temperature: 0.8,
    seed: 1000 + i,
    out: resolve(`pipeline/state/bench/line-${i}.wav`),
  }));
  writeFileSync("pipeline/state/bench/job.json", JSON.stringify(job));
  // The first call also loads the model: that's part of every real run too.
  const voices = timed(`Recording ${lines.length} voice lines`, resolve(PYTHON), ["chatterbox_job.py", resolve("pipeline/state/bench/job.json")], { cwd: "tools/tts" });

  const perFrame = render / FRAMES;
  const perLine = voices / lines.length;
  const hours = (perFrame * EPISODE.frames + perLine * EPISODE.lines * 1.6) / 3600; // 1.6: retakes and transcription
  const result = {
    machine: `${os.cpus()[0]?.model ?? "?"} x${os.cpus().length}, ${Math.round(os.totalmem() / 2 ** 30)} GB, ${process.platform}/${process.arch}`,
    secondsPerFrame: +perFrame.toFixed(2),
    secondsPerVoiceLine: +perLine.toFixed(1),
    hoursPerEpisode: +hours.toFixed(2),
    episodesPerWeek: Math.floor((168 * 0.8) / hours), // leaving a fifth of the week for everything else
  };
  writeFileSync("pipeline/state/bench.json", JSON.stringify(result, null, 1));
  rmSync("pipeline/state/bench", { recursive: true, force: true });
  console.log("\n", result);
  console.log(result.episodesPerWeek >= 3 ? "\nEnough for 3 episodes a week." : "\nNOT enough for 3 episodes a week on this machine.");
};

main();
