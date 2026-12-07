// The pipeline's command line.   npm run pipeline -- <command>
//
//   catalog                         print what scripts can use
//   ping                            test the AI key (one tiny request per model)
//   direct <screenplay.md> --id Ep04-TheOffer --part 4 --title "The Offer" [--end "Part 5: ..."]
//                                   screenplay -> checked, voiced episode draft
//   next                            what the Producer would do next, and every planned episode
//   books                           the book shortlist (and which are used)
//   write <id>                      the Writer (and Critic) on one planned episode, now
//   selftest                        the director loop end to end, with a scripted fake model
//                                   (no key needed): a broken draft must be caught and fixed

import { readFileSync, rmSync } from "node:fs";
import { catalog } from "./catalog";
import { direct } from "./agents/director";
import { writeDraftIndex, draftFile } from "./drafts";
import { createLlm, WaitLater, type Llm } from "./llm";
import { logEvent, setActivity } from "./state";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathOf, read } from "./artifacts";
import { recordVoices } from "./agents/director";
import { rewriteScreenplay, rewriteSeason } from "./agents/writers";
import { videoFile } from "./episodes";
import { describe, readJob, saveJob } from "./jobs";
import { qa } from "./qa";
import { writeScreenplay } from "./agents/writers";
import { planSeason } from "./agents/showrunner";
import { findBook, SHORTLIST, isFreeEverywhere, usedBooks } from "./books";
import { findPlanned, nextStep } from "./producer";
import { listSeasons } from "./artifacts";
import { plannedEpisodes } from "./plan";
import { withLock } from "./lock";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const need = (name: string) => {
  const v = flag(name);
  if (!v) throw new Error(`--${name} is required`);
  return v;
};

const minutes = (ms: number) => (ms >= 3_600_000 ? `${(ms / 3_600_000).toFixed(1)} h` : ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : `${Math.round(ms / 1000)} s`);

// WILLOWMERE_MAX_WAIT_MS (the GitHub studio): a longer wait ends the job
// (it's put back in the queue) instead of sleeping through it.
const MAX_WAIT = Number(process.env.WILLOWMERE_MAX_WAIT_MS ?? Infinity);
const waitingLlm = () =>
  createLlm({
    onWait: (why, ms) => {
      if (ms > MAX_WAIT) throw new WaitLater(why, new Date(Date.now() + ms));
      console.log(`  waiting ${minutes(ms)}: ${why}`);
      if (ms > 60_000) {
        setActivity({ state: "waiting", what: why, until: new Date(Date.now() + ms).toISOString() });
        logEvent("wait", `Waiting ${minutes(ms)}: ${why}`);
      }
    },
  });

// Runs one queued job from the dashboard (pipeline/jobs.ts) and records its outcome.
const runJob = async (id: string) => {
  const job = readJob(id);
  if (!job) throw new Error(`no job ${id}`);
  const done = (ok: boolean, result: string) => {
    saveJob({ ...readJob(id)!, status: ok ? "done" : "failed", ended: new Date().toISOString(), result });
    logEvent(ok ? "info" : "error", `${ok ? "Done" : "Failed"}: ${describe(job)}. ${result}`, { id: job.owner });
    if (!ok) process.exit(1);
  };
  const ep = async () => {
    const { episodes } = await import("../src/episodes");
    const e = episodes.find((x) => x.id === job.owner);
    if (!e) throw new Error(`no episode ${job.owner}`);
    return { title: e.title, part: e.part, screenplay: read(job.owner, "screenplay") ?? "(no screenplay)" };
  };
  try {
    if (job.kind === "rewrite" && job.target === "screenplay") {
      const rev = await rewriteScreenplay({ owner: job.owner, instruction: job.instruction }, waitingLlm());
      return done(true, rev ? "New screenplay saved. Update the script to match when you're happy with it." : "The Writer changed nothing.");
    }
    if (job.kind === "rewrite" && job.target === "plan") {
      const rev = await rewriteSeason({ owner: job.owner, instruction: job.instruction }, waitingLlm());
      return done(true, rev ? "New season plan saved." : "The Showrunner changed nothing.");
    }
    if ((job.kind === "rewrite" && job.target === "script") || job.kind === "redirect") {
      const e = await ep();
      const instruction =
        job.kind === "redirect"
          ? "The screenplay has changed. Bring the script in line with the screenplay as it is now: its dialogue, scenes and beats, word for word."
          : job.instruction;
      const res = await direct({ id: job.owner, ...e, revise: { instruction } }, { llm: waitingLlm() });
      return done(res.ok, res.ok ? `Script updated in ${res.rounds} round(s); every check passes. Render it to see it.` : `Couldn't pass the checks in ${res.rounds} rounds, so the script is as it was. ${res.problems.length} problem(s) are in the episode's rounds.`);
    }
    if (job.kind === "write") {
      const p = findPlanned(job.owner);
      if (!p) throw new Error(`${job.owner} isn't in any season plan`);
      const r = await writeScreenplay(p, waitingLlm());
      return done(
        r.ok,
        !r.ok
          ? `The Critic still had problems after ${r.rounds} drafts: ${r.problems.slice(0, 2).join(" · ")}`
          : r.blocked.length
            ? `Written, but it needs building first: ${r.blocked.join("; ")}`
            : `Screenplay written (${r.rounds} draft${r.rounds > 1 ? "s" : ""}); next, the Director.`,
      );
    }
    if (job.kind === "direct") {
      const p = findPlanned(job.owner);
      if (!p) throw new Error(`${job.owner} isn't in any season plan`);
      const screenplay = read(job.owner, "screenplay");
      if (!screenplay) throw new Error(`${job.owner} has no screenplay yet`);
      const res = await direct(
        { id: p.id, part: p.n, title: p.title, screenplay, endCard: p.next ? `Part ${p.next.n}: ${p.next.title}` : undefined },
        { llm: waitingLlm() },
      );
      return done(res.ok, res.ok ? `Script made in ${res.rounds} round(s); every check passes. Next, the render.` : `Couldn't pass the checks in ${res.rounds} rounds: ${res.problems.slice(0, 2).map((x) => x.what.split("\n")[0]).join(" · ")}`);
    }
    if (job.kind === "season") {
      const book = findBook(job.book);
      if (!book) throw new Error(`Book #${job.book} isn't on the shortlist (pipeline/books.ts)`);
      const r = await planSeason(book, job.owner, waitingLlm());
      return done(r.ok, r.ok ? `Season planned from ${book.title}${r.needsBuilding.length ? `; it needs building: ${r.needsBuilding.join("; ")}` : ""}. Read it in Season.` : `The plan still has problems: ${r.problems.slice(0, 2).join(" · ")}`);
    }
    if (job.kind === "check") {
      recordVoices();
      const r = qa(job.owner, pathOf(job.owner, "script"), "final");
      mkdirSync(`pipeline/work/${job.owner}`, { recursive: true });
      writeFileSync(`pipeline/work/${job.owner}/qa-latest.json`, JSON.stringify({ at: new Date().toISOString(), ...r }, null, 1));
      return done(r.ok, r.ok ? "Every check passes." : `${r.problems.length} problem(s): ${r.problems.slice(0, 3).map((p) => p.what.split("\n")[0]).join(" · ")}`);
    }
    if (job.kind === "render") {
      const npm = (args: string[]) => {
        const env = { ...process.env };
        delete env.WILLOWMERE_EPISODES;
        const r = spawnSync("npm", args, { stdio: "inherit", shell: true, env });
        if (r.status !== 0) throw new Error(`npm ${args.join(" ")} failed`);
      };
      setActivity({ state: "working", what: `Rendering ${job.owner}`, episode: job.owner });
      npm(["run", "voices"]);
      npm(["run", "audio"]);
      npm(["run", "assets:lock"]);
      const r = spawnSync("npx", ["remotion", "render", job.owner, `out/${videoFile(job.owner)}`, "--log=error"], { stdio: "inherit", shell: true });
      setActivity({ state: "idle", what: "Nothing running" });
      return done(r.status === 0, r.status === 0 ? "Rendered." : "The render failed: see the log.");
    }
  } catch (e) {
    if (e instanceof WaitLater) {
      // Back in the queue, as it was: a later run picks it up.
      saveJob({ ...readJob(id)!, status: "queued", started: undefined, result: `Waiting for the free quota (${e.why})` });
      setActivity({ state: "waiting", what: e.why, until: e.until.toISOString() });
      logEvent("wait", `${describe(job)}: waiting for the free quota until ${e.until.toISOString()}; it carries on then`, { id: job.owner });
      process.exit(3);
    }
    setActivity({ state: "idle", what: "Nothing running" });
    return done(false, e instanceof Error ? e.message : String(e));
  }
};

const commands: Record<string, () => Promise<void>> = {
  job: async () => {
    const j = readJob(args[1]);
    return withLock(j?.owner ?? "", j ? describe(j) : "a job", () => runJob(args[1]));
  },

  catalog: async () => console.log(catalog()),

  // What the Producer would do next, and every season's episodes (no model calls).
  next: async () => {
    for (const s of listSeasons()) {
      console.log(`Season ${s.number}: ${s.title}`);
      for (const p of plannedEpisodes(s)) console.log(`  ${String(p.n).padStart(2)}  ${p.id.padEnd(32)} ${p.next ? `-> Part ${p.next.n}` : "(last)"}`);
    }
    const step = nextStep();
    console.log(`\nNext: ${"job" in step ? step.why : step.stop}`);
  },

  books: async () => {
    const used = usedBooks();
    for (const b of SHORTLIST) console.log(`${String(b.gutenberg).padStart(5)}  ${used.has(b.gutenberg) ? "used " : isFreeEverywhere(b) ? "     " : "NOT PD"} ${b.title}, ${b.author} (d. ${b.died})`);
  },

  // The Writer on one planned episode, now (normally the Producer queues this).
  write: async () => {
    const p = findPlanned(args[1]);
    if (!p) throw new Error(`${args[1]} isn't in any season plan (see: npm run pipeline -- next)`);
    console.log(await withLock(p.id, "the Writer, from a terminal", () => writeScreenplay(p, waitingLlm())));
  },

  ping: async () => {
    // One tiny request to each model: proves the key, the address and the model names.
    const llm = createLlm({ onWait: (why, ms) => console.log(`  waiting ${minutes(ms)}: ${why}`) });
    for (const tier of ["bulk", "smart"] as const) {
      try {
        const reply = await llm.chat(tier, [{ role: "user", content: "Reply with exactly: Willowmere is listening." }], { purpose: "ping" });
        console.log(`${tier}: OK, "${String(reply).trim().slice(0, 80)}"`);
      } catch (e) {
        console.log(`${tier}: FAILED, ${e instanceof Error ? e.message : e}`);
        process.exitCode = 1;
      }
    }
  },

  direct: async () => {
    const llm = createLlm({
      onWait: (why, ms) => {
        console.log(`  waiting ${minutes(ms)}: ${why}`);
        if (ms > 60_000) {
          setActivity({ state: "waiting", what: why, until: new Date(Date.now() + ms).toISOString() });
          logEvent("wait", `Waiting ${minutes(ms)}: ${why}`);
        }
      },
    });
    const res = await direct(
      { id: need("id"), part: Number(need("part")), title: need("title"), endCard: flag("end"), screenplay: readFileSync(args[1], "utf8") },
      { llm },
    );
    if (!res.ok) {
      console.log(`Not done: ${res.problems.length} problem(s) left. See ${res.file}`);
      process.exit(1);
    }
    console.log(`Done: ${res.file} (${res.rounds} round(s))`);
  },

  selftest: async () => {
    // Ep02's own script, renamed, played back as the "model's" replies:
    // first with a mark that doesn't exist, then correct.
    const id = "Ep90-Selftest";
    const good = readFileSync("src/episodes/ep02-notes.ts", "utf8").replace('id: "Ep02-Notes"', `id: "${id}"`);
    const broken = good.replace('start: "atKettle"', 'start: "byTheAga"');
    const replies = [`Here's the episode:\n\`\`\`ts\n${broken}\`\`\``, `Fixed:\n\`\`\`ts\n${good}\`\`\``];
    const seen: string[] = [];
    const llm: Pick<Llm, "chat"> = {
      chat: async (_tier, messages) => {
        seen.push(messages[messages.length - 1].content);
        const r = replies.shift();
        if (!r) throw new Error("the director asked for more rounds than the test scripted");
        return r;
      },
    };
    try {
      const res = await direct({ id, part: 90, title: "Selftest", screenplay: "(the Ep02 screenplay)" }, { llm });
      const caught = seen[1]?.includes("byTheAga");
      console.log(`\nbroken draft caught and sent back: ${caught ? "yes" : "NO"}`);
      console.log(`fixed draft passes every check: ${res.ok ? "yes" : "NO"} (${res.rounds} rounds)`);
      if (!caught || !res.ok) process.exit(1);
    } finally {
      rmSync(draftFile(id), { force: true });
      writeDraftIndex();
      rmSync(`pipeline/work/${id}`, { recursive: true, force: true });
    }
  },
};

const main = async () => {
  const run = commands[args[0]];
  if (!run) {
    console.log(`commands: ${Object.keys(commands).join(", ")}`);
    process.exit(2);
  }
  await run();
};

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
