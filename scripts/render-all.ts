// Renders every episode in src/episodes/index.ts to out/<id>.mp4, e.g.
// Ep01-ThirtyDays -> out/ep01-thirty-days.mp4. Part of `npm run build:all`.

import { spawnSync } from "node:child_process";
import { episodes } from "../src/episodes";

for (const ep of episodes) {
  const file = `out/${ep.id.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}.mp4`;
  console.log(`\n${ep.id} -> ${file}`);
  const r = spawnSync("npx", ["remotion", "render", ep.id, file], { stdio: "inherit", shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
