# The studio on GitHub

The whole pipeline, with the laptop off. GitHub runs it for free (the repo is public, so Actions minutes are unlimited), and the dashboard is a website you can open on your phone.

| What | Where |
|---|---|
| Making episodes: writing, directing, voices, render | `.github/workflows/studio.yml`, on its own every hour (and whenever you ask for something from the phone). Each run works for up to ~5 hours, then saves everything back to the repo. A step that has to wait for the free AI quota goes back in the queue, and the next run carries on |
| The dashboard | GitHub Pages: `https://alakhsimarsingh.github.io/YT_AUTO/`. The same app as on the laptop, reading the studio's last snapshot. It checks for a newer one every 30 seconds |
| Your changes from the phone (approve, pause, ask an agent, edit, teach a note) | Each one starts the studio job with your request. It's done there; the page shows it a few minutes later |
| Finished videos | The repo's **studio** release (a pre-release, not a post). The site shows the newest 20 |

Everything is public, like the repo: anyone with the link can watch the dashboard and the videos, but only you can change anything.

## Set it up (once, about 5 minutes)

After this you never start anything by hand: the studio runs on its own at :17 past every hour.

1. **The AI key.** Repo → **Settings → Secrets and variables → Actions → New repository secret**. Name `LLM_API_KEY`, value: your Google AI Studio key (the one in `pipeline/.env`). The next hourly run starts working (the first one also installs the voice tools, ~15 minutes; later runs reuse them).
2. **The website.** Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**. Until then episodes are still made and saved; only the site isn't published.
3. **Your phone** (only if you want to change things from it; watching needs nothing). Open the site, then **Share → Add to Home Screen**. For approve / pause / edit: github.com → your picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**: repository access **Only select repositories → YT_AUTO**, permissions **Actions: Read and write**, nothing else. Paste it in the app's **Settings → GitHub key**. It stays on that phone, and it can start the studio's job and nothing more.

To stop it: **Pause** in the app, or repo → **Actions → Studio → ⋯ → Disable workflow**.

## The laptop

GitHub is the one that makes episodes. `npm run dashboard` on the laptop only shows and edits (after a `git pull`); it doesn't make anything. To make episodes on the laptop instead, disable the workflow first, then `npm run dashboard:laptop`; never both at once, or they make the same episode twice.

## Under the hood

`pipeline/studio.ts`: `apply` (your request, through the same code the laptop's dashboard uses: `pipeline/dashboard/api.ts`), `step` (the queue, then the Producer), `snapshot` (the site: every page's data as JSON, the videos, their posters). `WILLOWMERE_MAX_WAIT_MS` makes a long quota wait end the job cleanly instead of sleeping.
