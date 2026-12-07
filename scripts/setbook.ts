// A review sheet for a set: every camera, at two times of day, with people
// on its first marks.   npm run render:set -- bridge [night]
// Writes out/sets/<id>.png. Look at it before an episode uses the set.

import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { LOCATIONS } from "../src/world/locations";

const id = process.argv[2];
const l = LOCATIONS.find((x) => x.location.id === id)?.location;
if (!l) {
  console.error(`Which set? ${LOCATIONS.map((x) => x.location.id).join(", ")}`);
  process.exit(1);
}
const times = ["golden", process.argv[3] ?? "blue"];
const who = ["mira", "tobin", "june", "rowan"] as const;
const people = Object.entries(l.marks)
  .filter(([, m]) => m.heading !== undefined)
  .slice(0, 2)
  .map(([mark], i) => ({ id: who[i], mark }));
mkdirSync("out/sets", { recursive: true });
// Props go in a file: JSON on a Windows command line loses its quotes.
const props = `out/sets/${id}.props.json`;
writeFileSync(props, JSON.stringify({ location: id, times, people }));
const r = spawnSync("npx", ["remotion", "still", "SetBook", `out/sets/${id}.png`, "--frame=12", `--props=${props}`, "--log=error"], { stdio: "inherit", shell: process.platform === "win32" });
if (r.status === 0) console.log(`out/sets/${id}.png`);
process.exit(r.status ?? 1);
