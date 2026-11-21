// One-time setup on a fresh machine, after `npm ci`:   npm run setup
//
// 1. checks Node is the pinned version (.nvmrc)
// 2. creates the Python environment for the voice tools (tools/tts/.venv)
//    from the exact package list (tools/tts/requirements.lock.txt)
// 3. downloads the pinned voice and speech-recognition models
//
// Safe to run again: it skips what's already there.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const TTS = "tools/tts";
const win = process.platform === "win32";
const venvPython = `${TTS}/.venv/${win ? "Scripts/python.exe" : "bin/python"}`;
const PYTHON_VERSION = "3.14";
// An NVIDIA GPU gets the CUDA 12.8 build of torch; anything else (the
// Oracle ARM server) gets the CPU build of the same version.
const gpu = !process.env.WILLOWMERE_CPU && spawnSync("nvidia-smi", [], { stdio: "ignore" }).status === 0;
const TORCH_INDEX = `https://download.pytorch.org/whl/${gpu ? "cu128" : "cpu"}`;

const run = (cmd: string, args: string[], opts: { cwd?: string } = {}) => {
  console.log(`> ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, { stdio: "inherit", ...opts });
  if (r.status !== 0) throw new Error(`failed: ${cmd} ${args.join(" ")}`);
};

const main = () => {
  const want = readFileSync(".nvmrc", "utf8").trim().replace(/^v/, "");
  const have = process.versions.node;
  if (have !== want) console.warn(`! Node ${have}; this project is pinned to ${want} (.nvmrc). Other versions may work, but aren't what the episodes were made with.`);

  if (!existsSync(venvPython)) {
    // Windows has the py launcher; elsewhere call python3.14 directly.
    const [cmd, ...pre] = win ? ["py", `-${PYTHON_VERSION}`] : [`python${PYTHON_VERSION}`];
    run(cmd, [...pre, "-m", "venv", `${TTS}/.venv`]);
    run(venvPython, ["-m", "pip", "install", "--upgrade", "pip"]);
    let lock = `${TTS}/requirements.lock.txt`;
    if (!gpu) {
      // Same versions, CPU build: drop the "+cu128" local tag.
      writeFileSync(`${TTS}/requirements.cpu.txt`, readFileSync(lock, "utf8").replace(/\+cu128/g, ""));
      lock = `${TTS}/requirements.cpu.txt`;
      console.log("No NVIDIA GPU: installing the CPU build of torch (voices will be slower).");
    }
    run(venvPython, ["-m", "pip", "install", "-r", lock, "--extra-index-url", TORCH_INDEX]);
  } else console.log(`${venvPython} exists: skipping the Python install`);

  run(venvPython.replace(`${TTS}/`, ""), ["models.py"], { cwd: TTS });
  console.log("\nSetup done. Next: npm run assets:verify (the kept voices, score and fonts are intact), then npm run build:all.");
};

main();
