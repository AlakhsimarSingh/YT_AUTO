# The dashboard

One app for your phone and your computer: what the pipeline is doing, every episode (watch it, approve or reject it), the posting schedule, the free model budget, and the switches. It updates live, the moment the pipeline does.

```
npm run dashboard          # http://localhost:4173 (view and edit; GitHub makes the episodes)
npm run dashboard:laptop   # make episodes on this laptop instead (disable the GitHub workflow first)
```

| Tab | What's there |
|---|---|
| **Today** | What's happening now (or what it's waiting for, with a countdown), **Pause**, jobs in progress, the next post, how many episodes are ready, today's free model budget, connections. The gear opens **Settings**: approve automatically, pause, **make episodes automatically**, and how many finished episodes to **keep ready** |
| **Episodes** | Every episode with its poster, length and stage. Tap one for its sheet (below) |
| **Season** | Every episode in the plan and where it's up to (planned, writing, needs building, ...). The season plan: read it, edit it by hand, or ask the **Showrunner** to change it. The next season's book (or **Plan it now**). The season's notes, and every change to the plan |
| **Agents** | The six agents, what each does, and everything each one remembers. Teach any of them a note, pause a note, or forget it |
| **Activity** | Jobs, and everything the pipeline did, by day |

**An episode's sheet** has five tabs:

| Tab | What you can do |
|---|---|
| **Watch** | Play it, approve or reject it, see the director's rounds and the latest checks, render it again when the script has changed |
| **Screenplay** | Read it, **edit it by hand**, or **ask the Writer** to change it |
| **Script** | Read the episode's code, **edit it by hand** (it's checked before it's kept: if it doesn't compile, nothing changes and you see why), **ask the Director** to change it, bring it in line with a changed screenplay, run every check |
| **Notes** | The notes that apply to this episode, and teaching one |
| **History** | Every change, by you or an agent, with why. Look at any earlier version, or put it back |

## Asking an agent, and what it remembers

Every "Ask the …" box takes an instruction in plain words, and how long the agent should remember it:

| Choice | What happens |
|---|---|
| **Just this once** | Only this change. Nothing is remembered |
| **This episode** | It's remembered whenever that agent works on this episode |
| **This season** | ...on anything in this season |
| **Always** | ...on everything that agent does, from now on |

Remembered instructions become **notes** (`pipeline/memory/notes.json`, kept in git). Every agent reads its notes before it writes; where two disagree, the narrower one wins. You can see, pause or forget any note in Agents.

The work runs in the background, one job at a time (`pipeline/jobs.ts`), and waits for free model quota when it must. The page updates the moment it's done. Every change keeps the version it replaced in `pipeline/history/`.

Links: `/?open=Ep02-Notes`, `/?open=Ep02-Notes&tab=screenplay`, `/#season`.

## On your phone, with the laptop off

The studio can run on GitHub instead, with this same app as a website: see docs/STUDIO.md.

## On your phone, from anywhere (laptop on)

The dashboard only listens on its own machine. **Tailscale** (free for personal use) joins the server, your phone and your PC into a private network, with a proper HTTPS address. Nothing is opened to the internet, and there's no domain to buy.

1. Install **Tailscale** on your phone (App Store / Play Store) and your PC, and sign in with the same account.
2. On the server (or the laptop running the pipeline):
   ```
   sudo tailscale up
   sudo tailscale serve --bg 4173
   ```
   (`deploy/oracle/setup.sh` installs Tailscale and runs the dashboard as a service.)
3. Open `https://<machine-name>.<your-tailnet>.ts.net` on your phone. In Safari: **Share → Add to Home Screen**. It now opens full screen, like an app.

Belt and braces: put `DASHBOARD_TOKEN=<a long random word>` in `pipeline/.env`, then open the address once per device with `?token=<that word>` (it's remembered for a year).

## Design

After iOS and macOS: translucent glass over warm, slowly drifting light (Willowmere's golden hour), large titles that collapse into a compact bar as you scroll, a floating glass tab bar on the phone and a sidebar on the desktop, iOS switches and segmented controls, sheets that slide up and can be pulled down to close, and springy, quick motion. Dark and light follow the device. Motion is reduced when the device asks for it.

Plain HTML, CSS and JavaScript, served by Node's own web server: nothing to build, nothing extra to install. Files: `pipeline/dashboard/`.
