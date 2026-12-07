# The automated pipeline

From a public-domain book to a posted episode, three times a week, for free. Willowmere is the village; each season is one of its tales.

```
book ─► Showrunner ─► season beat sheet ─► Critic
                          │
                          ▼ (per episode)
                       Writer ─► screenplay ─► Critic
                          │
                          ▼
                      Director ─► episode script ─► QA (all the checks) ─┐
                          ▲                                               │ problems
                          └───────────────────────────────────────────────┘
                          │ passes
                          ▼
                voices ─► full QA ─► render ─► visual Critic (frame sheets)
                          │
                          ▼
                Strategist (titles, tags, thumbnail, slot) ─► queue ─► publish
                                                                  ▲
                Analyst (weekly) ── suggestions ──────────────────┘ (and to Writer/Director)
```

**Decided:** 3 posts a week (fixed). Episodes are approved automatically, with a switch to stop that at any time. Every story stays in Willowmere; new sets and characters are built by hand (Claude Code), never by the pipeline. Runs on GitHub with the laptop off (docs/STUDIO.md), or on the laptop.

## Phases

| Phase | What | State |
|---|---|---|
| 1 | Engine: LLM client (free-tier waits), catalogue, Director with QA fix loop, server setup, benchmark | **built** |
| 2 | Dashboard for PC and phone: status, queue, previews, approve/stop, logs (docs/DASHBOARD.md) | **built** |
| 3 | Showrunner, Writer, Critic, Producer: whole seasons from a book, made one step at a time | **built** |
| 4 | Publishing: YouTube (scheduled) and Instagram, the fixed schedule and a buffer | |
| 5 | Strategist (SEO, thumbnails, slot time) and Analyst (weekly analytics → suggestions) | |

## Phase 3: from a book to episodes

| File | What it does |
|---|---|
| `pipeline/books.ts` | The shortlist of books seasons can come from: famous, about our themes, and public domain everywhere (every author died over 70 years ago). Texts come from Project Gutenberg's mirror. To add a book, add it here. |
| `pipeline/agents/showrunner.ts` | Reads a book in pieces with Gemma (`seasons/<id>/digest/`, so it resumes after a restart), then plans a Willowmere season from it with Gemini: the arc, the episode table (with a **Sets** column), the hidden clues. The Critic checks it. |
| `pipeline/plan.ts` | Reads a plan's episode table: the episodes to make, in order, with their ids (`Ep04-TheOffer`; later seasons `S2E01-...`). Edit the table and what gets made changes. |
| `pipeline/agents/writers.ts` | The Writer's first draft of each screenplay, from its row in the plan, the episodes before it, and what later episodes reveal (which it must not give away). |
| `pipeline/agents/critic.ts` | Checks plans and screenplays: **lint** in code (every part there, only sets and people that exist, lines short enough to follow) and an **editor's read** by Gemma (first-watch clarity, the turn, the cliffhanger, no spoilers). The Writer revises up to twice. |
| `pipeline/producer.ts` | Decides the next step and queues it whenever the queue goes quiet: write, direct, render; a new season when all are made. Keeps a buffer of finished episodes (6 by default), then waits. Stops and says why when an episode needs you. |
| `pipeline/lock.ts` | One worker per episode, even across a terminal and the dashboard. |

**Sets and people are built by hand.** The Writer only uses what exists (`npm run pipeline -- catalog`). If a beat truly can't work without something new, the screenplay says so on a **Needs building:** line, the episode shows **Needs building** in the dashboard, and the Producer waits. Ask Claude Code to build it, or edit the screenplay so it isn't needed.

```
npm run pipeline -- next          # every planned episode, and what the Producer would do next
npm run pipeline -- books         # the shortlist, and which books are used
npm run pipeline -- write Ep05-LeavingSoon   # the Writer and Critic on one episode, now
```

The dashboard does all of this by itself while it runs (Settings → **Make episodes automatically**, **Keep ready**). The Season tab lists every episode in the plan with where it's up to, and picks the next season's book.

## Editing and memory (with Phase 2)

Everything is visible and changeable in the dashboard: the season plan (Showrunner), each screenplay (Writer), each script (Director). Edit by hand, or ask the agent; choose how long it remembers (once, this episode, this season, always). Notes: `pipeline/memory.ts`. History: `pipeline/artifacts.ts`. Background jobs: `pipeline/jobs.ts`. Seasons: `seasons/<id>/` (`season.json`, `plan.md`). See docs/DASHBOARD.md.

## Phase 1: what exists

| File | What it does |
|---|---|
| `pipeline/llm.ts` | Talks to any OpenAI-compatible endpoint. Counts requests against the free daily budget (resets midnight Pacific) and waits instead of failing: per-minute pace, daily reset, rate-limit replies. Logs every call to `pipeline/state/llm-log.jsonl`. |
| `pipeline/config.ts`, `pipeline/.env.example` | Endpoint, key, models ("smart" = Gemini Flash, "bulk" = Gemma) and budgets. |
| `pipeline/catalog.ts` | Everything a script can use, generated from the code (locations, marks, cameras, cast, gestures, sounds). |
| `pipeline/agents/director.ts` | Screenplay → episode script → QA → fix, up to `DIRECTOR_ROUNDS`; then voices → full QA. Every round is kept in `pipeline/work/<id>/`. A draft that never passes is taken out of the project, so it can't break anything else. |
| `pipeline/qa.ts`, `pipeline/probe.ts` | The same checks as every hand-made episode, on one draft, as plain-English problems. |
| `pipeline/bench.ts` | How long one episode takes on this machine. |
| `deploy/oracle/` | Creating and setting up the free server. |

## Commands

```
npm run pipeline -- catalog       # what scripts can use
npm run pipeline -- selftest      # the director loop end to end, no key needed
npm run pipeline -- direct screenplay.md --id Ep04-TheOffer --part 4 --title "The Offer" --end "Part 5: Leaving Soon"
npm run pipeline:bench            # episodes per week this machine can make
```

## Measured

| Machine | One episode | Per week (80% busy) |
|---|---|---|
| Laptop, GPU (i7-13700HX) | 0.42 h | 300+ |
| Laptop, CPU only (software rendering) | 0.63 h | 200+ |
| Oracle ARM, 4 cores | run `npm run pipeline:bench` there | |

## Free-tier budget

Gemini Flash: about 20 requests a day (the client stops at 18). The Director uses one request per round, up to 6 per episode. At 3 episodes a week the writing and directing fit easily; everything else uses Gemma (about 1,000 a day). Free-tier prompts may be used by Google to improve its products.
