// Compiles one episode the way the renderer will, and prints the result as
// one JSON line: {"ok":true} or {"ok":false,"error":"..."}. Used by qa.ts.
//   WILLOWMERE_EPISODES=<id> tsx pipeline/probe.ts <id>

import { compileEpisode } from "../src/director/episode";

const main = async () => {
  const id = process.argv[2];
  try {
    const { episodes } = await import("../src/episodes");
    const ep = episodes.find((e) => e.id === id);
    if (!ep) throw new Error(`No episode with id "${id}" (is it in src/episodes/drafts/index.ts?)`);
    const e = compileEpisode(ep);
    console.log(JSON.stringify({ ok: true, seconds: e.seconds }));
  } catch (err) {
    console.log(JSON.stringify({ ok: false, error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) }));
  }
};

void main();
