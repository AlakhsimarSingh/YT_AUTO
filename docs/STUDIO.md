# The studio on GitHub

The whole pipeline, with the laptop off. GitHub runs it for free (the repo is public, so Actions minutes are unlimited), and the dashboard is a website you can open on your phone.

| What | Where |
|---|---|
| Making episodes: writing, directing, voices, render | `.github/workflows/studio.yml`, every hour and whenever you ask for something. Each run works for up to ~5 hours, then saves everything back to the repo. A step that has to wait for the free AI quota goes back in the queue, and the next run carries on |
| The dashboard | GitHub Pages: `https://alakhsimarsingh.github.io/YT_AUTO/`. The same app as on the laptop, reading the studio's last snapshot. It checks for a newer one every 30 seconds |
| Your changes from the phone (approve, pause, ask an agent, edit, teach a note) | Each one starts the studio job with your request. It's done there; the page shows it a few minutes later |
| Finished videos | The repo's **studio** release (a pre-release, not a post). The site shows the newest 20 |

Everything is public, like the repo: anyone with the link can watch the dashboard and the videos, but only you can change anything.

## Set it up (once, about 10 minutes)

1. **The AI key.** Repo → **Settings → Secrets and variables → Actions → New repository secret**. Name `LLM_API_KEY`, value: your Google AI Studio key (the one in `pipeline/.env`).
2. **The website.** Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Switch it on.** Same page, **Variables** tab → **New repository variable**: name `STUDIO_ON`, value `true`. (Until then the hourly runs do nothing, so the laptop and GitHub never both make episodes. Set it to `false` to hand back to the laptop.)
4. **First run.** Repo → **Actions → Studio → Run workflow**. The first run installs the voice tools and models (~15 minutes; later runs reuse them), then starts working.
5. **Your phone.** Open the site, then **Share → Add to Home Screen**. To change things from it: github.com → your picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**: repository access **Only select repositories → YT_AUTO**, permissions **Actions: Read and write**, nothing else. Paste it in the app's **Settings → GitHub key**. It stays on that phone. That key can start the studio's job and nothing more.
6. **The videos made on the laptop** (optional). Repo → **Releases → Draft a new release**, tag `studio`, tick **Set as a pre-release**, attach the `.mp4` files from `out/`, publish. Skip this and the studio re-renders them itself.

## One studio at a time

The studio saves its work into the repo after every run. If you also run the dashboard on the laptop, `git pull` first and stop the GitHub studio while you do (Settings → Pause, or disable the workflow), so the two don't make the same episode twice.

## Under the hood

`pipeline/studio.ts`: `apply` (your request, through the same code the laptop's dashboard uses: `pipeline/dashboard/api.ts`), `step` (the queue, then the Producer), `snapshot` (the site: every page's data as JSON, the videos, their posters). `WILLOWMERE_MAX_WAIT_MS` makes a long quota wait end the job cleanly instead of sleeping.
