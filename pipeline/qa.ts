// Runs every check on one draft episode and returns the problems in words
// the director can act on. The same checks gate every human-written episode:
//   1. TypeScript: the script is well formed (marks, actors, gestures exist)
//   2. the director compiles it (timing, cues, shots make sense)
//   3. the episode and pace tests (tests/episodes.test.ts, tests/retention.test.ts)
// Stage "draft" skips the two voice checks: voices are recorded only once
// the script is otherwise sound (they take minutes on the server's CPU).

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

export type Problem = { where: string; what: string };
export type QaResult = { ok: boolean; problems: Problem[] };

const ANSI = /\u001b\[[0-9;]*m/g;
const clip = (s: string, n = 700) => (s.length > n ? `${s.slice(0, n)} …` : s);
const VOICE_CHECKS = /generated voice|says its line/;

const run = (cmd: string, args: string[], env: Record<string, string> = {}) =>
  spawnSync(cmd, args, { encoding: "utf8", shell: true, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });

export const typecheck = (file: string): Problem[] => {
  const r = run("npx", ["tsc", "--noEmit", "--pretty", "false"]);
  const lines = `${r.stdout}${r.stderr}`.split(/\r?\n/).filter((l) => /error TS\d+/.test(l));
  const mine = lines.filter((l) => l.replace(/\\/g, "/").includes(file.replace(/\\/g, "/")));
  // Errors elsewhere mean the project itself is broken: report them too.
  return (mine.length ? mine : lines).slice(0, 25).map((l) => ({ where: "TypeScript", what: l.replace(/^.*?\(\d+,\d+\): /, (m) => m.replace(/^.*[\\/]/, "")) }));
};

// Compiles the episode the way the renderer will (catches timing and script errors).
export const probe = (id: string): Problem[] => {
  const r = run("npx", ["tsx", "pipeline/probe.ts", id], { WILLOWMERE_EPISODES: id });
  const out = `${r.stdout}`.split(/\r?\n/).find((l) => l.startsWith("{"));
  if (!out) return [{ where: "compile", what: clip(`${r.stdout}${r.stderr}`.replace(ANSI, "")) }];
  const res = JSON.parse(out) as { ok: boolean; error?: string };
  return res.ok ? [] : [{ where: "compile", what: res.error ?? "unknown error" }];
};

type VitestJson = { testResults: { name: string; message?: string; assertionResults: { fullName: string; status: string; failureMessages: string[] }[] }[] };

export const tests = (id: string, stage: "draft" | "final"): Problem[] => {
  mkdirSync("pipeline/state", { recursive: true });
  const out = resolve(`pipeline/state/qa-${id}.json`);
  rmSync(out, { force: true });
  run("npx", ["vitest", "run", "tests/episodes.test.ts", "tests/retention.test.ts", "--reporter=json", `--outputFile=${JSON.stringify(out)}`], { WILLOWMERE_EPISODES: id });
  if (!existsSync(out)) return [{ where: "tests", what: "the test run crashed before reporting" }];
  const j = JSON.parse(readFileSync(out, "utf8")) as VitestJson;
  const problems: Problem[] = [];
  for (const f of j.testResults) {
    if (f.message && !f.assertionResults.length) problems.push({ where: "tests", what: clip(f.message.replace(ANSI, "")) });
    for (const a of f.assertionResults) {
      if (a.status !== "failed") continue;
      if (stage === "draft" && VOICE_CHECKS.test(a.fullName)) continue;
      // Only checks about this episode (the file also has generic ones).
      if (!a.fullName.includes(id) && !/script errors/.test(a.fullName)) continue;
      problems.push({ where: a.fullName.replace(/^episode /, ""), what: clip(a.failureMessages.join("\n").replace(ANSI, "").replace(/\n\s+at .*$/gm, "")) });
    }
  }
  return problems;
};

export const qa = (id: string, file: string, stage: "draft" | "final"): QaResult => {
  const steps = [() => typecheck(file), () => probe(id), () => tests(id, stage)];
  for (const step of steps) {
    const problems = step();
    if (problems.length) return { ok: false, problems };
  }
  return { ok: true, problems: [] };
};
