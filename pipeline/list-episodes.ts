// Prints every episode as JSON (id, title, part, length, draft or not). Run
// as its own process by the dashboard, so edited scripts are always re-read.

import { compileEpisode } from "../src/director/episode";
import { drafts } from "../src/episodes/drafts";
import { END_CARD_SECONDS } from "../src/director/timing";
import { episodes } from "../src/episodes";

const draftIds = new Set(drafts.map((d) => d.id));
const out = episodes.map((ep) => {
  let seconds: number | null = null;
  let posterAt: number | null = null;
  try {
    const e = compileEpisode(ep);
    seconds = Math.round(e.seconds * 10) / 10;
    // The poster: the middle of the longest stretch with no caption on screen
    // (not the first second, and not the end card).
    const subs = e.subtitles.map((s) => [s.from / e.fps, s.to / e.fps]).sort((a, b) => a[0] - b[0]);
    let best = [0, 0];
    let at = 1;
    for (const [a, b] of [...subs, [e.seconds - END_CARD_SECONDS - 1, e.seconds]]) {
      if (a - at > best[1] - best[0]) best = [at, a];
      at = Math.max(at, b);
    }
    posterAt = Math.round(((best[0] + best[1]) / 2) * 10) / 10;
  } catch {
    seconds = null;
  }
  return { id: ep.id, title: ep.title, part: ep.part, seconds, posterAt, draft: draftIds.has(ep.id), endCard: "endCard" in ep ? (ep.endCard ?? null) : null };
});
console.log(`@@${JSON.stringify(out)}`);
