// Every episode is listed here once. From this list:
//   - Root.tsx registers a composition per episode
//   - tests/episodes.test.ts runs motion, overlap and script QA on each
// Drafts from the automated pipeline (./drafts) come after the published ones.
// WILLOWMERE_EPISODES=<id>,<id> narrows the list (the pipeline checks one draft at a time).
import { compileEpisode } from "../director/episode";
import type { AnyEpisode, Episode } from "../director/types";
import { drafts } from "./drafts";
import { ep00Unplayed } from "./ep00-unplayed";
import { ep01ThirtyDays } from "./ep01-thirty-days";
import { ep02Notes } from "./ep02-notes";
import { ep03Stolen } from "./ep03-stolen";

const all: AnyEpisode[] = [ep00Unplayed, ep01ThirtyDays, ep02Notes, ep03Stolen as unknown as Episode, ...drafts];
const only = typeof process !== "undefined" ? process.env?.WILLOWMERE_EPISODES : undefined;

export const episodes: AnyEpisode[] = only ? all.filter((e) => only.split(",").includes(e.id)) : all;

export const compiledEpisodes = () => episodes.map((e) => compileEpisode(e));
