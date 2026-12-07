# Willowmere

A cozy-looking, grown-up village drama in one-minute vertical episodes, for YouTube Shorts and Instagram Reels. Everything is made in code: the 3D village and its people (Remotion + React Three Fiber), the voices (local text-to-speech), the music and sound (synthesised), and the writing (an automated pipeline of AI agents on free model tiers).

Willowmere is the village. Each season is one of its tales, adapted from a public-domain book.

| Where | What |
|---|---|
| `src/` | The renderer: the director (episode scripts → shots), the world, the characters, audio |
| `src/episodes/` | The episodes, one script each (`drafts/` holds the pipeline's) |
| `docs/` | World bible, scripting guide, screenplays, reproducing, the pipeline, the dashboard, the channel |
| `seasons/` | Each season's plan |
| `pipeline/` | The automated pipeline: Showrunner, Writer, Critic, Director, Producer, and the dashboard |
| `tools/tts/` | Voice generation |
| `deploy/oracle/` | Running it 24/7 on a free server |
| `tests/` | Checks on every episode: timing, sound, clarity, reproducibility |

```
npm ci && npm run setup   # dependencies, voices toolchain
npm run audio             # music and sound (generated, not kept in git)
npm test                  # every check
npm run dashboard         # the dashboard, at http://localhost:4173
```

Episodes are made by GitHub on its own every hour: see `docs/STUDIO.md`.

See `docs/REPRODUCING.md` to build any episode from scratch, and `docs/PIPELINE.md` for how episodes are made automatically.
