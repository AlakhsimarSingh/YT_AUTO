// Pipeline settings, from pipeline/.env (never committed; see .env.example).

import { existsSync, readFileSync } from "node:fs";

const ENV = "pipeline/.env";
const env: Record<string, string> = { ...(process.env as Record<string, string>) };
if (existsSync(ENV)) {
  for (const line of readFileSync(ENV, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const num = (k: string, d: number) => (env[k] ? Number(env[k]) : d);

// Two kinds of model: "smart" for the steps where quality matters (writing,
// directing, critique), "bulk" for cheap, plentiful work (summaries, small fixes).
export type Tier = "smart" | "bulk";

export const config = {
  baseUrl: (env.LLM_BASE_URL ?? "http://localhost:3001/v1").replace(/\/$/, ""),
  apiKey: /^PASTE|paste-the/.test(env.LLM_API_KEY ?? "") ? "" : (env.LLM_API_KEY ?? ""),
  maxRetries: num("LLM_MAX_RETRIES", 40),
  tiers: {
    // Free AI Studio limits (Nov 2026): Flash ~10/min, 20/day; Gemma 4 ~15/min, 1000/day.
    // Stay a little under, so other tools sharing the key never push us over.
    smart: { model: env.LLM_SMART_MODEL ?? "gemini-3.5-flash", perDay: num("LLM_SMART_PER_DAY", 18), perMinute: num("LLM_SMART_PER_MINUTE", 8) },
    bulk: { model: env.LLM_BULK_MODEL ?? "gemma-4-31b-it", perDay: num("LLM_BULK_PER_DAY", 900), perMinute: num("LLM_BULK_PER_MINUTE", 12) },
  } satisfies Record<Tier, { model: string; perDay: number; perMinute: number }>,
  // How many times the director may try to fix a draft that fails QA.
  directorRounds: num("DIRECTOR_ROUNDS", 6),
};
