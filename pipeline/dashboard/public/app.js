// Willowmere dashboard. Plain JS, no build step: the server sends this file as is.
"use strict";

// --- icons (SF Symbols in spirit: rounded, 1.8 stroke) ------------------------------------
const svg = (body, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;
const I = {
  today: svg('<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>'),
  episodes: svg('<rect x="5" y="2.8" width="14" height="18.4" rx="3"/><path d="m10.5 9 4 3-4 3z" fill="currentColor"/>'),
  season: svg('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10l2 2h6.5A1.5 1.5 0 0 1 20 7.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M8 12h8M8 15.5h5"/>'),
  agents: svg('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3c2.4.2 4.1 1.8 4.7 4.2"/>'),
  activity: svg('<path d="M3 12h4l2.5-6 5 12L17 12h4"/>'),
  settings: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2 1.2M17.8 15.3l2 1.2M4.2 16.5l2-1.2M17.8 8.7l2-1.2"/><circle cx="12" cy="12" r="7"/>'),
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.3v13.4a1 1 0 0 0 1.5.86l10.7-6.7a1 1 0 0 0 0-1.72L9.5 4.44A1 1 0 0 0 8 5.3z"/></svg>',
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'stroke-width="2.4"'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>', 'stroke-width="2.6"'),
  chevron: svg('<path d="m9 5 7 7-7 7"/>', 'class="chev" stroke-width="2.6"'),
  calendar: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  stack: svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
  sparkle: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5c.5 4.6 2.9 7 7.5 7.5-4.6.5-7 2.9-7.5 7.5-.5-4.6-2.9-7-7.5-7.5 4.6-.5 7-2.9 7.5-7.5z"/></svg>',
  film: svg('<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 3v18M16 3v18M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4"/>'),
  wand: svg('<path d="m4 20 11-11M14 4v3M18 8h3M17 5l2-2M19 12l1.5 1.5"/>'),
  wave: svg('<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>', 'stroke-width="2"'),
  hourglass: svg('<path d="M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9"/>'),
  warn: svg('<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.3v.2"/>', 'stroke-width="2"'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>', 'stroke-width="2"'),
  cpu: svg('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3"/>'),
  pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  send: svg('<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>', 'stroke-width="2.4"'),
  trash: svg('<path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9.5 7V4.5h5V7"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  refresh: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'),
  doc: svg('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'),
  code: svg('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>'),
};

const STILL = new URLSearchParams(location.search).has("still");
if (STILL) document.documentElement.classList.add("still");

const TABS = [
  { id: "today", title: "Today", icon: I.today, bar: true },
  { id: "episodes", title: "Episodes", icon: I.episodes, bar: true },
  { id: "season", title: "Season", icon: I.season, bar: true },
  { id: "agents", title: "Agents", icon: I.agents, bar: true },
  { id: "activity", title: "Activity", icon: I.activity, bar: true },
  { id: "settings", title: "Settings", icon: I.settings, bar: false },
];

const STAGES = {
  planned: { label: "Planned", c: "var(--grey)" },
  writing: { label: "Writing", c: "var(--purple)" },
  written: { label: "Written", c: "var(--purple)" },
  blocked: { label: "Needs building", c: "var(--yellow)" },
  directing: { label: "Directing", c: "var(--blue)" },
  voicing: { label: "Recording voices", c: "var(--purple)" },
  failed: { label: "Needs help", c: "var(--red)" },
  ready: { label: "Ready to render", c: "var(--yellow)" },
  rendered: { label: "Waiting for you", c: "var(--yellow)" },
  approved: { label: "Approved", c: "var(--green)" },
  rejected: { label: "Rejected", c: "var(--red)" },
  scheduled: { label: "Scheduled", c: "var(--accent)" },
  posted: { label: "Posted", c: "var(--grey)" },
};

const EVENT_LOOK = {
  approved: { icon: I.check, c: "var(--green)" },
  rejected: { icon: I.x, c: "var(--red)" },
  control: { icon: I.pause, c: "var(--grey)" },
  director: { icon: I.wand, c: "var(--blue)" },
  qa: { icon: I.check, c: "var(--purple)" },
  voices: { icon: I.wave, c: "var(--purple)" },
  render: { icon: I.film, c: "var(--accent)" },
  wait: { icon: I.hourglass, c: "var(--yellow)" },
  error: { icon: I.warn, c: "var(--red)" },
  info: { icon: I.info, c: "var(--grey)" },
};

// Each agent's face: an initial on its own colour.
const AGENT_LOOK = {
  showrunner: { c: "#ff9f0a" },
  writer: { c: "#bf5af2" },
  director: { c: "#0a84ff" },
  critic: { c: "#ff453a" },
  strategist: { c: "#30d158" },
  analyst: { c: "#64d2ff" },
};
const AGENT_NAME = { showrunner: "Showrunner", writer: "Writer", director: "Director", critic: "Critic", strategist: "Strategist", analyst: "Analyst" };
const avatar = (agent) => `<span class="avatar" style="background:${AGENT_LOOK[agent]?.c ?? "var(--grey)"}">${esc(AGENT_NAME[agent]?.[0] ?? "?")}</span>`;
const TARGET_AGENT = { plan: "showrunner", screenplay: "writer", script: "director" };

// How long an agent remembers what you tell it.
const SCOPES = {
  once: { label: "Just this once", hint: () => "Only this change. Nothing is remembered." },
  episode: { label: "This episode", hint: (a) => `The ${a} will remember this whenever it works on this episode.` },
  season: { label: "This season", hint: (a) => `The ${a} will remember this for everything in this season.` },
  agent: { label: "Always", hint: (a) => `The ${a} will remember this on everything, from now on.` },
};
const scopeLabel = (s) => (s.kind === "agent" ? "Always" : s.kind === "season" ? "This season" : `Episode ${s.id}`);

// --- small helpers -------------------------------------------------------------------------
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Two homes for the same app. On the laptop (npm run dashboard) it talks to
// its own server. On GitHub Pages (window.STUDIO, set by pipeline/studio.ts)
// it reads the studio's last snapshot (data/*.json), and every change you
// make starts the studio's GitHub job with your request: it's done there,
// and the page catches up a few minutes later.
const STUDIO = window.STUDIO || null;
const GH_KEY = "wm-github-key";
const ghKey = () => {
  try {
    return localStorage.getItem(GH_KEY) || "";
  } catch {
    return "";
  }
};
const dataPath = (path) => `data/${path.split("?")[0].replace(/^\/api\//, "")}.json?v=${encodeURIComponent(S.version ?? "")}`;
const mediaUrl = (file) => (STUDIO ? `media/${encodeURIComponent(file)}` : `/media/${encodeURIComponent(file)}`);
const posterUrl = (file) => (STUDIO ? `media/posters/${encodeURIComponent(file)}.jpg` : `/poster/${encodeURIComponent(file)}`);
const dispatch = async (method, path, body) => {
  const key = ghKey();
  if (!key) throw new Error("To change things from here, add your GitHub key in Settings.");
  const r = await fetch(`https://api.github.com/repos/${STUDIO.repo}/actions/workflows/${STUDIO.workflow}/dispatches`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, accept: "application/vnd.github+json", "content-type": "application/json" },
    body: JSON.stringify({ ref: STUDIO.ref || "main", inputs: { request: JSON.stringify({ method, path, body }) } }),
  });
  if (r.status === 401 || r.status === 403) throw new Error("GitHub didn't accept the key. Check it in Settings.");
  if (!r.ok) throw new Error(`GitHub said ${r.status}`);
  toast("Sent to the studio. It shows here in a few minutes.", I.hourglass);
  return { ok: true, queued: true, studio: true };
};
const api = async (path, opts = {}) => {
  if (STUDIO) {
    const method = (opts.method || "GET").toUpperCase();
    if (method !== "GET") return dispatch(method, path, opts.body ? JSON.parse(opts.body) : {});
    const r = await fetch(dataPath(path), { cache: "no-store" });
    if (!r.ok) throw new Error(r.status === 404 ? "Not in the studio's last snapshot yet" : `${r.status} ${path}`);
    return r.json();
  }
  const r = await fetch(path, { ...opts, headers: { "content-type": "application/json" } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || `${r.status} ${path}`), { body });
  return body;
};
const post = (path, data, method = "POST") => api(path, { method, body: JSON.stringify(data ?? {}) });
const fmtWhen = (iso) => new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const fmtDay = (iso) => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(iso));
const fmtTime = (iso) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const nyTime = (iso) => new Intl.DateTimeFormat(undefined, { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const fmtLen = (s) => (s == null ? "" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
const countdown = (iso) => {
  let s = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 1000));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
};
const ago = (iso) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return fmtDay(iso);
};
const chip = (stage) => {
  const st = STAGES[stage] ?? { label: stage, c: "var(--grey)" };
  return `<span class="chip" style="--c:${st.c}">${esc(st.label)}</span>`;
};

// A small Markdown reader for screenplays and plans: headings, quotes,
// lists, tables, rules, bold, italic, code. Everything is escaped first.
const inline = (s) =>
  esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>");
const md = (text) => {
  const out = [];
  const lines = String(text ?? "").replace(/\r\n/g, "\n").split("\n");
  let list = false;
  const close = () => list && (out.push("</ul>"), (list = false));
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\|/.test(l)) {
      close();
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      i--;
      const cells = (r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const body = rows.filter((r) => !/^\|[\s:|-]+\|$/.test(r));
      out.push(`<div class="table"><table>${body.map((r, k) => `<tr>${cells(r).map((c) => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join("")}</tr>`).join("")}</table></div>`);
    } else if (/^#{1,2} /.test(l)) close(), out.push(`<h3>${inline(l.replace(/^#+ /, ""))}</h3>`);
    else if (/^#{3,} /.test(l)) close(), out.push(`<h4>${inline(l.replace(/^#+ /, ""))}</h4>`);
    else if (/^---+$/.test(l.trim())) close(), out.push("<hr>");
    else if (/^> /.test(l)) close(), out.push(`<blockquote>${inline(l.slice(2))}</blockquote>`);
    else if (/^\s*[-*] /.test(l)) {
      if (!list) out.push("<ul>"), (list = true);
      out.push(`<li>${inline(l.replace(/^\s*[-*] /, ""))}</li>`);
    } else if (l.trim()) close(), out.push(`<p>${inline(l)}</p>`);
    else close();
  }
  close();
  return out.join("");
};

// --- state ---------------------------------------------------------------------------------
const S = {
  tab: TABS.some((t) => `#${t.id}` === location.hash) ? location.hash.slice(1) : "today",
  overview: null,
  episodes: null,
  events: null,
  jobs: [],
  seasons: [],
  season: null, // the season shown in the Season tab
  agents: null,
  filter: "all",
  live: false,
  sheet: null, // the episode open in the sheet, with its details
  sheetTab: "watch",
  lastEvent: null,
  pendingRender: false,
};

const load = async () => {
  const [overview, episodes, events, jobs, seasons, agents, books] = await Promise.all([
    api("/api/overview"),
    api("/api/episodes"),
    api("/api/events?limit=150"),
    api("/api/jobs"),
    api("/api/seasons"),
    api("/api/agents"),
    api("/api/books"),
  ]);
  const seasonId = S.season?.id ?? seasons[0]?.id;
  const season = seasonId ? await api(`/api/seasons/${encodeURIComponent(seasonId)}`) : null;
  // New events since we last looked become toasts (not on first load).
  if (S.lastEvent && events.length) {
    for (const e of events.filter((x) => x.at > S.lastEvent).slice(0, 2).reverse()) toast(e.text, EVENT_LOOK[e.kind]?.icon ?? I.info);
  }
  S.lastEvent = events[0]?.at ?? S.lastEvent ?? "";
  Object.assign(S, { overview, episodes, events, jobs, seasons, season, agents, books });
};

// Don't redraw under someone's fingers: typing, or an editor open.
const busy = () => {
  const a = document.activeElement;
  return Boolean($(".editor-layer")) || (a && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)) || [...document.querySelectorAll("textarea.ask")].some((t) => t.value.trim());
};

// --- chrome: sidebar, tab bar, nav bar -----------------------------------------------------
const renderChrome = () => {
  $("#sidebar").innerHTML = `
    <div class="brand"><img src="/icon-180.png" alt="">Willowmere</div>
    ${TABS.map((t) => `<button class="side-item pressable ${S.tab === t.id ? "on" : ""}" data-tab="${t.id}">${t.icon}${t.title}</button>`).join("")}
    <div class="side-foot"><span class="live ${S.live ? "" : "off"}"><i></i>${STUDIO ? (S.version ? `Studio · ${ago(S.version)}` : "Studio") : S.live ? "Live" : STILL ? "Snapshot" : "Reconnecting…"}</span></div>`;
  $("#tabbar").innerHTML = TABS.filter((t) => t.bar)
    .map((t) => `<button class="tab ${S.tab === t.id ? "on" : ""}" data-tab="${t.id}">${t.icon}<span>${t.title}</span></button>`)
    .join("");
  $("#navbar").textContent = TABS.find((t) => t.id === S.tab).title;
};

const titleRow = (title, sub, gear = false) =>
  `<div class="title-row"><h1 class="large-title">${esc(title)}</h1>${gear ? `<button class="gear pressable" data-tab="settings" aria-label="Settings">${I.settings}</button>` : ""}</div><p class="subtitle">${esc(sub)}</p>`;

// --- Today -----------------------------------------------------------------------------------
const ring = (parts) => {
  const rs = [40, 27];
  return `<svg class="ring" viewBox="0 0 92 92">${parts
    .map((p, i) => {
      const r = rs[i];
      const c = 2 * Math.PI * r;
      const k = Math.min(1, p.limit ? p.used / p.limit : 0);
      return `<circle class="track" cx="46" cy="46" r="${r}"/><circle class="bar" cx="46" cy="46" r="${r}" stroke="${p.color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - k)}"/>`;
    })
    .join("")}</svg>`;
};

const jobRow = (j) => {
  const icon = j.status === "running" ? '<span class="spin" style="color:var(--accent)"></span>' : j.status === "queued" ? `<span style="color:var(--text-3)">${I.hourglass}</span>` : j.status === "done" ? `<span style="color:var(--green)">${I.check}</span>` : `<span style="color:var(--red)">${I.warn}</span>`;
  const when = j.status === "running" ? "working…" : j.status === "queued" ? "waiting its turn" : ago(j.ended ?? j.created);
  return `<div class="job">${icon}<div class="grow">${esc(j.label)}<div class="small">${esc(j.owner)} · ${when}${j.result && j.status !== "running" ? ` · ${esc(j.result)}` : ""}</div></div></div>`;
};

const today = () => {
  const o = S.overview;
  const paused = o.control.paused;
  const a = o.activity;
  const state = paused ? "paused" : a.state;
  const word = { working: "Working", waiting: "Waiting", idle: "Idle", paused: "Paused" }[state] ?? state;
  const what = paused ? "The pipeline will stop after its current step." : a.what;
  const next = o.schedule.next;
  const weeks = o.buffer / o.schedule.perWeek;
  const inProgress = S.episodes.filter((e) => ["writing", "written", "blocked", "directing", "voicing", "failed"].includes(e.stage));
  const pr = o.producer;
  const active = S.jobs.filter((j) => j.status === "running" || j.status === "queued");
  const [smart, bulk] = o.quota;
  return `
    ${titleRow("Today", new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date()), true)}
    <div class="grid stagger">
      ${STUDIO && !ghKey() ? `<div class="banner"><span class="grow">You're looking at the studio on GitHub. To change anything from this device, add your GitHub key.</span><button class="btn small pressable" data-tab="settings">Settings</button></div>` : ""}
      <section class="card glass status">
        <div class="status-row"><span class="dot ${state}"></span><span class="status-word">${esc(word)}</span></div>
        <div class="status-what">${esc(what)}</div>
        ${a.state === "waiting" && a.until && !paused ? `<div class="status-sub">Carries on in <b data-countdown="${a.until}">${countdown(a.until)}</b></div>` : ""}
        ${a.episode ? `<div><button class="btn pressable" data-open="${esc(a.episode)}">Open episode ${I.chevron}</button></div>` : ""}
        ${
          !paused && o.control.producing && pr && !active.length && (pr.next || pr.stop !== a.what)
            ? `<div class="status-sub">${pr.next ? `Next: ${esc(pr.next)}` : esc(pr.stop)}</div>`
            : !o.control.producing
              ? `<div class="status-sub">Making episodes automatically is off (Settings).</div>`
              : ""
        }
        <button class="btn ${paused ? "primary" : ""} wide pressable" data-action="toggle-pause">${paused ? `${I.play} Resume` : `${I.pause} Pause pipeline`}</button>
      </section>

      ${active.length ? `<div><div class="section-title">Working on</div><div class="jobs">${active.map(jobRow).join("")}</div></div>` : ""}

      <div class="grid two">
        <section class="card glass">
          <div class="label">${I.calendar} Next post</div>
          <div class="big-number" data-countdown="${next[0]}">${countdown(next[0])}</div>
          <div class="status-sub">${fmtWhen(next[0])} your time · ${esc(nyTime(next[0]))} in New York</div>
          <div class="slots">${next
            .slice(0, 3)
            .map((d, i) => `<div class="slot ${i === 0 ? "next" : ""}">${new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(d))}<b>${fmtTime(d)}</b></div>`)
            .join("")}</div>
        </section>
        <section class="card glass">
          <div class="label">${I.stack} Ready to post</div>
          <div class="big-number">${o.buffer} <small>episode${o.buffer === 1 ? "" : "s"}</small></div>
          <div class="status-sub">${weeks >= 1 ? `About ${weeks.toFixed(1)} weeks ahead` : "Less than a week queued"}</div>
          <div class="slots">
            <div class="slot"><b>${o.counts.inProgress}</b>in progress</div>
            <div class="slot" ${o.counts.needsHelp ? 'style="color:var(--red)"' : ""}><b>${o.counts.needsHelp}</b>need help</div>
          </div>
        </section>
      </div>

      <section class="card glass">
        <div class="label">${I.sparkle} Free model budget</div>
        <div class="rings">
          ${ring([
            { ...smart, color: "var(--accent)" },
            { ...bulk, color: "var(--blue)" },
          ])}
          <div class="ring-legend">
            <div><span class="swatch" style="background:var(--accent)"></span><b>${smart.used}</b> / ${smart.limit} <span class="status-sub">${esc(smart.model)}</span></div>
            <div><span class="swatch" style="background:var(--blue)"></span><b>${bulk.used}</b> / ${bulk.limit} <span class="status-sub">${esc(bulk.model)}</span></div>
            <div class="status-sub">Refreshes in <span data-countdown="${smart.resetsAt}">${countdown(smart.resetsAt)}</span></div>
          </div>
        </div>
      </section>

      <div>
        <div class="section-title">In progress</div>
        ${
          inProgress.length
            ? `<div class="list glass">${inProgress.map(epRow).join("")}</div>`
            : `<div class="list glass"><div class="row plain"><span class="grow" style="color:var(--text-2)">Nothing in progress right now.</span></div></div>`
        }
      </div>

      <div>
        <div class="section-title">Connections</div>
        <div class="list glass">
          ${connRow("Gemini (free)", o.connections.llm, o.connections.llm ? "Connected" : "Add a key in pipeline/.env", "var(--purple)", I.sparkle)}
          ${connRow("YouTube", o.connections.youtube, "Comes with publishing", "#ff3b30", I.play)}
          ${connRow("Instagram", o.connections.instagram, "Comes with publishing", "#d6249f", I.film)}
        </div>
      </div>
    </div>`;
};

const connRow = (name, on, off, color, icon) => `
  <div class="row"><span class="icon-tile" style="background:${color}">${icon}</span>
    <span class="grow">${esc(name)}<div class="small">${on ? "Connected" : esc(off)}</div></span>
    <span class="chip" style="--c:${on ? "var(--green)" : "var(--grey)"}">${on ? "On" : "Off"}</span></div>`;

const epRow = (e) => `
  <button class="row pressable" data-open="${esc(e.id)}">
    <span class="icon-tile" style="background:${(STAGES[e.stage] ?? {}).c ?? "var(--grey)"}">${e.stage === "failed" ? I.warn : e.stage === "voicing" ? I.wave : e.video ? I.play : I.wand}</span>
    <span class="grow">${esc(e.title)}<div class="small">Part ${e.part} · ${esc((STAGES[e.stage] ?? {}).label ?? e.stage)}${e.round ? ` · round ${e.round}` : ""}</div></span>
    ${I.chevron}
  </button>`;

// --- Episodes ----------------------------------------------------------------------------------
const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "progress", label: "Working", test: (e) => ["directing", "voicing", "ready"].includes(e.stage) },
  { id: "ready", label: "Ready", test: (e) => ["rendered", "approved", "scheduled"].includes(e.stage) },
  { id: "help", label: "Help", test: (e) => ["failed", "rejected"].includes(e.stage) },
  { id: "posted", label: "Posted", test: (e) => e.stage === "posted" },
];

const episodes = () => {
  const f = FILTERS.find((x) => x.id === S.filter) ?? FILTERS[0];
  const list = S.episodes.filter(f.test);
  return `
    ${titleRow("Episodes", `${S.episodes.length} in Willowmere so far`)}
    <div class="segmented" id="segmented"><div class="thumb"></div>${FILTERS.map((x) => `<button data-filter="${x.id}" class="${x.id === f.id ? "on" : ""}">${x.label}</button>`).join("")}</div>
    ${
      list.length
        ? `<div class="episodes stagger">${list
            .map(
              (e) => `
        <button class="ep glass pressable" data-open="${esc(e.id)}">
          <div class="ep-art">
            ${e.video ? `<img loading="lazy" src="${posterUrl(e.video)}" alt="" onerror="this.remove()">` : `<div class="placeholder">${I.wand}</div>`}
            <span class="part">Part ${e.part}</span>
            ${e.seconds ? `<span class="length">${fmtLen(e.seconds)}</span>` : ""}
          </div>
          <div class="ep-body"><div class="ep-title">${esc(e.title)}</div>${chip(e.stage)}</div>
        </button>`,
            )
            .join("")}</div>`
        : `<div class="empty">${I.episodes}<div>Nothing here yet.</div></div>`
    }`;
};

// Slide the segmented control's thumb under the chosen option.
const placeThumbs = (animate) => {
  document.querySelectorAll(".segmented").forEach((seg) => {
    const on = $("button.on", seg);
    const thumb = $(".thumb", seg);
    if (!on || !thumb) return;
    if (!animate) thumb.style.transition = "none";
    thumb.style.left = `${on.offsetLeft}px`;
    thumb.style.width = `${on.offsetWidth}px`;
    if (!animate) requestAnimationFrame(() => (thumb.style.transition = ""));
  });
};

// --- asking an agent, and what it remembers ------------------------------------------------------
// target: plan | screenplay | script. The scope buttons say how long the
// agent should remember the instruction.
const composer = (target, owner, placeholder) => {
  const agent = TARGET_AGENT[target];
  const name = AGENT_NAME[agent];
  const scopes = target === "plan" ? ["once", "season", "agent"] : ["once", "episode", "season", "agent"];
  return `
    <div class="composer glass" data-composer data-target="${target}" data-owner="${esc(owner)}" data-remember="once">
      <div class="composer-head">${avatar(agent)}Ask the ${name}</div>
      <textarea class="ask" placeholder="${esc(placeholder)}"></textarea>
      <div class="scope">${scopes.map((s) => `<button data-scope="${s}" class="${s === "once" ? "on" : ""}">${SCOPES[s].label}</button>`).join("")}</div>
      <div class="composer-foot"><span class="hint" data-hint>${esc(SCOPES.once.hint(name))}</span><button class="btn primary small pressable" data-action="ask">${I.send} Send</button></div>
    </div>`;
};

const noteRow = (n, showAgent = false) => `
  <div class="row note ${n.active ? "" : "off"}">
    ${showAgent ? avatar(n.agent) : `<span class="icon-tile" style="background:${AGENT_LOOK[n.agent]?.c ?? "var(--grey)"}">${esc(AGENT_NAME[n.agent][0])}</span>`}
    <span class="grow">${esc(n.text)}<div class="small">${esc(AGENT_NAME[n.agent])} · ${esc(scopeLabel(n.scope))} · ${ago(n.at)}${n.active ? "" : " · paused"}</div></span>
    <button class="icon-btn pressable" data-note-toggle="${esc(n.id)}" aria-label="${n.active ? "Pause" : "Use again"}">${n.active ? I.pause : I.play}</button>
    <button class="icon-btn pressable" data-note-delete="${esc(n.id)}" aria-label="Delete">${I.trash}</button>
  </div>`;

// Add a note by hand (not tied to a rewrite).
const noteForm = (agents, scopes) => `
  <div class="composer glass" data-noteform>
    <div class="composer-head">${I.sparkle} Teach an agent</div>
    <textarea class="ask" placeholder="e.g. Tobin never says more than two sentences in a row."></textarea>
    <div class="toolbar" style="margin:0">
      <select class="select" data-note-agent>${agents.map((a) => `<option value="${a}">${AGENT_NAME[a]}</option>`).join("")}</select>
      <select class="select" data-note-scope>${scopes.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>
      <span style="flex:1"></span>
      <button class="btn primary small pressable" data-action="add-note">${I.send} Add</button>
    </div>
  </div>`;

const historyRows = (owner, revs) =>
  revs.length
    ? `<div class="list glass">${revs
        .map(
          (r) => `<div class="row">
        ${r.by === "you" ? `<span class="icon-tile" style="background:var(--accent)">${I.pencil}</span>` : avatar(r.by)}
        <span class="grow">${esc(r.why)}<div class="small">${r.by === "you" ? "You" : esc(AGENT_NAME[r.by] ?? r.by)} · ${esc(r.kind)} · ${ago(r.at)}</div></span>
        ${r.file ? `<button class="icon-btn pressable" data-view-rev="${esc(owner)}|${r.n}" aria-label="See the version before">${I.eye}</button><button class="icon-btn pressable" data-restore="${esc(owner)}|${r.n}" aria-label="Put it back">${I.undo}</button>` : ""}
      </div>`,
        )
        .join("")}</div>`
    : `<div class="list glass"><div class="row plain"><span class="grow small" style="font-size:14px">No changes yet. Every edit, yours or an agent's, is kept here and can be put back.</span></div></div>`;

// --- Season ------------------------------------------------------------------------------------------
const season = () => {
  const s = S.season;
  if (!s) return `${titleRow("Season", "No seasons yet")}<div class="empty">${I.season}<div>The Showrunner will plan the first one.</div></div>`;
  return `
    ${titleRow(`Season ${s.number}: ${s.title}`, s.books.join(" · "))}
    ${S.seasons.length > 1 ? `<div class="segmented">${S.seasons.map((x) => `<button data-season="${esc(x.id)}" class="${x.id === s.id ? "on" : ""}">Season ${x.number}</button>`).join("")}</div>` : ""}
    <div class="stagger">
      ${jobsFor(s.jobs)}
      <div class="section-title">Episodes in the plan</div>
      <div class="list glass">${(s.planned ?? []).map(plannedRow).join("") || '<div class="row plain"><span class="grow small">The plan has no episode table yet.</span></div>'}</div>
      <div class="section-title">The plan</div>
      ${composer("plan", s.id, "e.g. Make episode 5 end on Rowan's father at the window, not on June.")}
      <div class="toolbar"><button class="btn small tint pressable" data-edit="${esc(s.id)}|plan">${I.pencil} Edit the plan</button></div>
      <div class="doc glass">${md(s.plan)}</div>
      ${nextSeasonCard()}
      <div class="section-title">Season notes</div>
      ${s.notes.length ? `<div class="list glass">${s.notes.map((n) => noteRow(n)).join("")}</div>` : `<div class="list glass"><div class="row plain"><span class="grow small" style="font-size:14px">Notes for everything in this season appear here.</span></div></div>`}
      <div class="section-title">Changes</div>
      ${historyRows(s.id, s.history)}
    </div>`;
};

// One row of the plan's episode table, with where it's up to.
const plannedRow = (p) => {
  const st = STAGES[p.stage] ?? STAGES.planned;
  const tag = `<span class="icon-tile" style="background:${st.c}">${p.stage === "blocked" || p.stage === "failed" ? I.warn : p.video ? I.play : p.stage === "planned" ? I.doc : I.wand}</span>`;
  const why = p.stage === "blocked" && p.problems.length ? `: ${esc(p.problems.map((x) => x.what.replace(/^Needs building: /, "")).join("; "))}` : p.stage === "planned" ? ` · ${esc(p.situation.replace(/[*_]/g, "").slice(0, 90))}` : "";
  const body = `<span class="grow">${p.n}. ${esc(p.title)}<div class="small">${esc(st.label)}${why}</div></span>`;
  return p.exists ? `<button class="row pressable" data-open="${esc(p.id)}">${tag}${body}<span class="chev">${I.chevron}</span></button>` : `<div class="row">${tag}${body}</div>`;
};

// Where the next season comes from: the book shortlist.
const nextSeasonCard = () => {
  const books = (S.books ?? []).filter((b) => !b.used);
  if (!books.length) return "";
  const chosen = S.overview.control.nextBook ?? books[0].gutenberg;
  const b = books.find((x) => x.gutenberg === chosen) ?? books[0];
  const planning = S.jobs.some((j) => j.kind === "season" && (j.status === "queued" || j.status === "running"));
  return `
    <div class="section-title">The next season</div>
    <section class="card glass">
      <div class="status-sub" style="font-size:14px">When every planned episode is made, the Showrunner reads the next book and plans a new season in Willowmere. Every book here is public domain everywhere.</div>
      <select class="select" data-next-book style="width:100%">${books.map((x) => `<option value="${x.gutenberg}" ${x.gutenberg === b.gutenberg ? "selected" : ""}>${esc(x.title)}, ${esc(x.author)}</option>`).join("")}</select>
      <div class="status-sub" style="font-size:14px">${esc(b.why)}.</div>
      <div class="toolbar" style="margin:0"><button class="btn small tint pressable" data-action="plan-season" ${planning ? "disabled" : ""}>${I.sparkle} ${planning ? "The Showrunner is on it" : "Plan it now"}</button></div>
    </section>`;
};

const jobsFor = (jobs) => {
  const show = (jobs ?? []).filter((j) => j.status === "running" || j.status === "queued" || Date.now() - new Date(j.ended ?? j.created).getTime() < 6 * 3600e3);
  return show.length ? `<div class="jobs">${show.map(jobRow).join("")}</div>` : "";
};

// --- Agents -----------------------------------------------------------------------------------------
const agents = () => {
  const seasonScopes = S.seasons.map((s) => [`season:${s.id}`, `Season ${s.number}`]);
  return `
    ${titleRow("Agents", "Who writes Willowmere, and what they remember")}
    <div class="grid stagger">
      ${noteForm(Object.keys(AGENT_NAME), [["agent", "Always"], ...seasonScopes])}
      ${S.agents
        .map(
          (a) => `
        <section class="card glass agent-card">
          <div class="agent-head">${avatar(a.id)}<div class="grow"><div class="agent-name">${esc(a.name)}</div><div class="status-sub" style="font-size:14px">${esc(a.role)}</div></div><span class="chip" style="--c:${a.tier === "smart" ? "var(--accent)" : "var(--blue)"}">${a.tier === "smart" ? "Gemini" : "Gemma"}</span></div>
          ${a.notes.length ? `<div class="list" style="background:var(--fill)">${a.notes.map((n) => noteRow(n)).join("")}</div>` : `<div class="status-sub" style="font-size:14px">No notes yet. Teach it above, or choose "Always" when you ask it for a change.</div>`}
        </section>`,
        )
        .join("")}
    </div>`;
};

// --- Activity -----------------------------------------------------------------------------------
const activity = () => {
  const groups = new Map();
  for (const e of S.events) {
    const d = new Date(e.at);
    const key = d.toDateString() === new Date().toDateString() ? "Today" : d.toDateString() === new Date(Date.now() - 864e5).toDateString() ? "Yesterday" : new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(d);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  return `
    ${titleRow("Activity", "What the pipeline has been doing")}
    ${S.jobs.length ? `<div class="section-title">Jobs</div><div class="jobs">${S.jobs.slice(0, 8).map(jobRow).join("")}</div>` : ""}
    ${
      S.events.length
        ? [...groups]
            .map(
              ([day, evs]) => `
      <div class="section-title">${esc(day)}</div>
      <div class="list glass">${evs
        .map((e) => {
          const look = EVENT_LOOK[e.kind] ?? EVENT_LOOK.info;
          const id = e.data && e.data.id;
          const openable = id && S.episodes.some((x) => x.id === id);
          return `<${openable ? `button data-open="${esc(id)}"` : "div"} class="row ${openable ? "pressable" : ""}"><span class="icon-tile" style="background:${look.c}">${look.icon}</span><span class="grow">${esc(e.text)}</span><span class="meta">${fmtTime(e.at)}</span></${openable ? "button" : "div"}>`;
        })
        .join("")}</div>`,
            )
            .join("")
        : `<div class="empty">${I.activity}<div>No activity yet. It appears here as the pipeline works.</div></div>`
    }`;
};

// --- Settings ------------------------------------------------------------------------------------
const settings = () => {
  const o = S.overview;
  const m = o.machine;
  return `
    ${titleRow("Settings", "How Willowmere runs")}
    <div class="section-title">Publishing</div>
    <div class="list glass">
      <div class="row"><span class="icon-tile" style="background:var(--green)">${I.check}</span>
        <span class="grow">Approve automatically<div class="small">Finished episodes go straight into the posting queue</div></span>
        <button class="switch ${o.control.autoApprove ? "on" : ""}" data-action="toggle-auto" aria-label="Approve automatically"></button></div>
      <div class="row"><span class="icon-tile" style="background:var(--red)">${I.pause}</span>
        <span class="grow">Pause the pipeline<div class="small">It finishes its current step, then waits</div></span>
        <button class="switch ${o.control.paused ? "on" : ""}" data-action="toggle-pause" aria-label="Pause"></button></div>
    </div>
    <div class="section-title">Making episodes</div>
    <div class="list glass">
      <div class="row"><span class="icon-tile" style="background:var(--purple)">${I.wand}</span>
        <span class="grow">Make episodes automatically<div class="small">The Writer, Critic, Director and renders, one step at a time, from the season plans</div></span>
        <button class="switch ${o.control.producing ? "on" : ""}" data-action="toggle-producing" aria-label="Make episodes automatically"></button></div>
      <div class="row"><span class="icon-tile" style="background:var(--accent)">${I.stack}</span>
        <span class="grow">Keep ready<div class="small">${o.banked} finished now · it stops making new ones when this many are waiting</div></span>
        <span class="stepper"><button class="icon-btn pressable" data-action="buffer-down" aria-label="Fewer">&minus;</button><b>${o.control.buffer}</b><button class="icon-btn pressable" data-action="buffer-up" aria-label="More">+</button></span></div>
    </div>
    <div class="section-title">Schedule</div>
    <div class="list glass">
      <div class="row"><span class="icon-tile" style="background:var(--accent)">${I.calendar}</span><span class="grow">Posts a week</span><span class="meta">${o.schedule.perWeek}</span></div>
      ${o.schedule.next
        .slice(0, 3)
        .map((d) => `<div class="row"><span class="icon-tile" style="background:var(--fill-2);color:var(--text-2)">${I.play}</span><span class="grow">${fmtWhen(d)}<div class="small">${esc(nyTime(d))} in New York</div></span><span class="meta" data-countdown="${d}">${countdown(d)}</span></div>`)
        .join("")}
    </div>
    <div class="section-title">Models</div>
    <div class="list glass">${o.quota
      .map((q) => `<div class="row"><span class="icon-tile" style="background:${q.tier === "smart" ? "var(--accent)" : "var(--blue)"}">${I.sparkle}</span><span class="grow">${esc(q.model)}<div class="small">${q.tier === "smart" ? "Writing, directing, critique" : "Bulk work"}</div></span><span class="meta">${q.limit} a day</span></div>`)
      .join("")}</div>
    <div class="section-title">This machine</div>
    <div class="list glass">
      <div class="row"><span class="icon-tile" style="background:var(--grey)">${I.cpu}</span><span class="grow">${esc(m.name)}<div class="small">${m.cores} cores · ${m.memoryGb} GB · up ${m.uptimeH} h</div></span><span class="meta">load ${m.load.toFixed(1)}</span></div>
      ${m.bench ? `<div class="row"><span class="icon-tile" style="background:var(--purple)">${I.film}</span><span class="grow">One episode takes<div class="small">${esc(m.bench.machine)}</div></span><span class="meta">${Math.round(m.bench.hoursPerEpisode * 60)} min</span></div>` : ""}
    </div>
    ${
      STUDIO
        ? `<div class="section-title">GitHub key</div>
    <div class="list glass">
      <div class="row plain"><span class="grow small" style="font-size:14px">This studio runs on GitHub. To change anything from this device (approve, pause, ask an agent, edit), it needs a key that may start the studio's job, and nothing else. Make one at github.com → Settings → Developer settings → Fine-grained tokens: only the repository <b>${esc(STUDIO.repo)}</b>, permission <b>Actions: Read and write</b>. It stays on this device.</span></div>
      <div class="row"><input class="select" type="password" autocomplete="off" placeholder="github_pat_…" data-gh-key value="${esc(ghKey())}" style="flex:1"><button class="btn small primary pressable" data-action="save-gh-key">Save</button></div>
    </div>`
        : ""
    }
    <div class="section-title">On your phone</div>
    <div class="list glass"><div class="row plain"><span class="grow small" style="font-size:14px">In Safari, tap Share → <b>Add to Home Screen</b>. Willowmere then opens full screen, like an app.</span></div></div>`;
};

// --- the episode sheet --------------------------------------------------------------------------
const SHEET_TABS = [
  { id: "watch", label: "Watch" },
  { id: "screenplay", label: "Screenplay" },
  { id: "script", label: "Script" },
  { id: "notes", label: "Notes" },
  { id: "history", label: "History" },
];

const watchPanel = (d) => `
  <div class="detail">
    <div>
      ${
        d.video
          ? `<div class="player"><video src="${mediaUrl(d.video)}" poster="${posterUrl(d.video)}" controls playsinline preload="metadata"></video></div>`
          : `<div class="no-video">${
            d.stage === "failed"
              ? "An agent couldn't get this one through the checks. Its notes are on the right."
              : d.stage === "blocked"
                ? `Written, but it needs building first: ${esc(d.problems.map((x) => x.what.replace(/^Needs building: /, "")).join("; "))}. Ask Claude Code to build it, or edit the screenplay so it isn't needed.`
                : d.stage === "writing" || d.stage === "written"
                  ? "The screenplay is being written and checked. The Director makes the script next, then it's rendered."
                  : "No video yet. It appears here once the episode is rendered."
          }</div>`
      }
    </div>
    <div style="display:grid;gap:16px;align-content:start">
      <div class="kv">${chip(d.stage)}<span class="chip" style="--c:var(--text-2)">Part ${d.part}</span>${d.seconds ? `<span class="chip" style="--c:var(--text-2)">${fmtLen(d.seconds)}</span>` : ""}${d.handMade ? `<span class="chip" style="--c:var(--accent)">Hand-made</span>` : `<span class="chip" style="--c:var(--purple)">Pipeline</span>`}${d.season ? `<span class="chip" style="--c:var(--text-2)">${esc(d.season.title)}</span>` : ""}</div>
      ${d.approval ? `<div class="status-sub">${d.approval.decision === "approved" ? "Approved" : "Rejected"} ${d.approval.by === "auto" ? "automatically" : "by you"} · ${ago(d.approval.at)}</div>` : ""}
      ${d.videoBehind ? `<div class="banner"><span class="grow">The script has changed since this video was made.</span><button class="btn small pressable" data-job="render">${I.refresh} Render</button></div>` : ""}
      ${jobsFor(d.jobs)}
      ${d.qaLatest ? `<div class="banner ${d.qaLatest.ok ? "good" : "bad"}"><span class="grow">${d.qaLatest.ok ? "Every check passes" : `${d.qaLatest.problems.length} check(s) failing`} · ${ago(d.qaLatest.at)}</span></div>` : ""}
      <div class="actions">
        <button class="btn primary pressable" data-action="approve" ${d.stage === "approved" ? "disabled" : ""}>${I.check} Approve</button>
        <button class="btn danger pressable" data-action="reject" ${d.stage === "rejected" ? "disabled" : ""}>${I.x} Reject</button>
      </div>
      ${
        d.rounds.length
          ? `<div><div class="section-title" style="margin-top:6px">Director's rounds</div><div class="timeline">${d.rounds
              .map(
                (r) => `<div class="round"><div class="round-head"><span class="chip" style="--c:${r.ok ? "var(--green)" : "var(--red)"}">${r.ok ? "Passed" : `${r.problems.length} problem${r.problems.length === 1 ? "" : "s"}`}</span>Round ${r.round}<span class="status-sub" style="margin-left:auto">${esc(r.stage)}</span></div>${
                  r.problems.length ? `<ul>${r.problems.slice(0, 8).map((p) => `<li><b>${esc(p.where)}</b>: <code>${esc(p.what)}</code></li>`).join("")}</ul>` : ""
                }</div>`,
              )
              .join("")}</div></div>`
          : ""
      }
    </div>
  </div>`;

const screenplayPanel = (d) => `
  ${composer("screenplay", d.id, "e.g. Give Pip a funnier first line, and make it clearer that Gran has died.")}
  <div class="toolbar"><button class="btn small tint pressable" data-edit="${esc(d.id)}|screenplay">${I.pencil} Edit by hand</button><span class="status-sub" style="font-size:13px">${esc(d.files.screenplay)}</span></div>
  ${d.screenplay ? `<div class="doc">${md(d.screenplay)}</div>` : `<div class="empty">${I.doc}<div>No screenplay yet.</div></div>`}`;

const scriptPanel = (d) => `
  ${d.scriptBehind ? `<div class="banner"><span class="grow">The screenplay has changed since this script was made.</span><button class="btn small pressable" data-job="redirect">${I.wand} Update the script</button></div>` : ""}
  ${d.videoBehind ? `<div class="banner"><span class="grow">The script has changed since the video was made.</span><button class="btn small pressable" data-job="render">${I.refresh} Render</button></div>` : ""}
  ${composer("script", d.id, "e.g. Hold on June's face longer after the last line, and cut to the well sooner.")}
  <div class="toolbar"><button class="btn small tint pressable" data-edit="${esc(d.id)}|script">${I.pencil} Edit by hand</button><button class="btn small pressable" data-job="check">${I.check} Run the checks</button><span class="status-sub" style="font-size:13px">${esc(d.files.script)}</span></div>
  ${d.script ? `<div class="code">${esc(d.script)}</div>` : `<div class="empty">${I.code}<div>No script yet.</div></div>`}`;

const notesPanel = (d) => `
  ${noteForm(["writer", "director", "critic", "strategist"], [[`episode:${d.id}`, "This episode"], ...(d.season ? [[`season:${d.season.id}`, "This season"]] : []), ["agent", "Always"]])}
  <div class="section-title">Notes that apply to this episode</div>
  ${d.notes.length ? `<div class="list glass">${d.notes.map((n) => noteRow(n)).join("")}</div>` : `<div class="list glass"><div class="row plain"><span class="grow small" style="font-size:14px">None yet. Notes you give for this episode or its season appear here. Notes for "Always" are in Agents.</span></div></div>`}`;

const PANELS = { watch: watchPanel, screenplay: screenplayPanel, script: scriptPanel, notes: notesPanel, history: (d) => historyRows(d.id, d.history) };

const sheetHtml = (d) => `
  <div class="scrim" id="scrim"></div>
  <section class="sheet" id="sheet" role="dialog" aria-modal="true">
    <div class="grabber" id="grabber"></div>
    <div class="sheet-head" id="sheet-head"><h2>${esc(d.title)}</h2><button class="close" data-action="close">${I.x}</button></div>
    <div class="sheet-body">${sheetBody(d)}</div>
  </section>`;
const sheetBody = (d) => `
  <div class="segmented" id="sheet-tabs"><div class="thumb"></div>${SHEET_TABS.map((t) => `<button data-sheet-tab="${t.id}" class="${t.id === S.sheetTab ? "on" : ""}">${t.label}</button>`).join("")}</div>
  <div class="view">${PANELS[S.sheetTab](d)}</div>`;

const openSheet = async (id, tab = "watch") => {
  let d;
  try {
    d = await api(`/api/episodes/${encodeURIComponent(id)}`);
  } catch {
    return toast("Couldn't open that episode", I.warn);
  }
  S.sheet = d;
  S.sheetTab = tab;
  $("#sheet-root").innerHTML = sheetHtml(d);
  document.body.style.overflow = "hidden";
  placeThumbs(false);
  requestAnimationFrame(() => requestAnimationFrame(() => [$("#scrim"), $("#sheet")].forEach((el) => el.classList.add("show"))));
  dragToDismiss();
};
const redrawSheet = () => {
  const body = $("#sheet .sheet-body");
  if (!body || !S.sheet) return;
  body.innerHTML = sheetBody(S.sheet);
  placeThumbs(false);
};

const closeSheet = () => {
  const sheet = $("#sheet");
  if (!sheet) return;
  $("video", sheet)?.pause();
  [$("#scrim"), sheet].forEach((el) => el.classList.remove("show"));
  sheet.style.transform = "";
  S.sheet = null;
  document.body.style.overflow = "";
  setTimeout(() => !S.sheet && ($("#sheet-root").innerHTML = ""), 550);
};

// Pull the sheet down to close it, as on iOS.
const dragToDismiss = () => {
  const sheet = $("#sheet");
  let y0 = null;
  let dy = 0;
  const start = (e) => {
    if (innerWidth >= 900) return;
    y0 = e.clientY;
    dy = 0;
    sheet.classList.add("dragging");
    e.target.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    sheet.style.transform = `translateY(${dy}px)`;
    $("#scrim").style.opacity = String(Math.max(0, 1 - dy / 500));
  };
  const end = () => {
    if (y0 === null) return;
    y0 = null;
    sheet.classList.remove("dragging");
    $("#scrim").style.opacity = "";
    if (dy > 110) closeSheet();
    else sheet.style.transform = "";
  };
  for (const el of [$("#grabber"), $("#sheet-head")]) {
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }
};

// --- the editor (and reading an old version) -----------------------------------------------------
const KIND_NAME = { plan: "Season plan", screenplay: "Screenplay", script: "Script" };
const contentOf = (owner, kind) => (kind === "plan" ? S.season?.plan : S.sheet?.[kind]) ?? "";

const openEditor = (owner, kind, opts = {}) => {
  const readOnly = Boolean(opts.readOnly);
  const layer = document.createElement("div");
  layer.className = "editor-layer";
  layer.innerHTML = `
    <div class="editor-head">
      <button class="btn small pressable" data-editor="cancel">${readOnly ? "Close" : "Cancel"}</button>
      <h3>${esc(opts.title ?? `${KIND_NAME[kind]} · ${owner}`)}</h3>
      ${readOnly ? `<button class="btn small primary pressable" data-editor="restore">${I.undo} Put back</button>` : `<button class="btn small primary pressable" data-editor="save">Save</button>`}
    </div>
    <textarea class="editor ${kind === "script" ? "" : "prose"}" spellcheck="${kind === "script" ? "false" : "true"}" ${readOnly ? "readonly" : ""}></textarea>
    <div class="editor-foot">
      ${readOnly ? "" : `<input class="field" data-why placeholder="What did you change? (optional, kept in the history)">`}
      <div data-editor-msg></div>
    </div>`;
  $("textarea", layer).value = opts.content ?? contentOf(owner, kind);
  document.body.append(layer);
  if (!readOnly) $("textarea", layer).focus();
  layer.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-editor]");
    if (!b) return;
    if (b.dataset.editor === "cancel") return layer.remove(), flushRender();
    if (b.dataset.editor === "restore") {
      layer.remove();
      return restore(owner, opts.rev);
    }
    const msg = $("[data-editor-msg]", layer);
    b.disabled = true;
    msg.innerHTML = kind === "script" ? `<div class="banner"><span class="spin"></span><span class="grow">Checking the script compiles…</span></div>` : "";
    try {
      const r = await post("/api/document", { owner, kind, content: $("textarea", layer).value, why: $("[data-why]", layer).value }, "PUT");
      if (!r.ok) {
        b.disabled = false;
        msg.innerHTML = `<div class="banner bad"><span class="grow"><b>Not saved: the script doesn't compile.</b><br>${r.problems
          .slice(0, 6)
          .map((p) => esc(p.what))
          .join("<br>")}</span></div>`;
        return;
      }
      layer.remove();
      toast(r.rev ? (kind === "script" ? "Saved. Running the full checks…" : "Saved") : "No changes", I.check);
      flushRender();
      refresh();
    } catch (err) {
      b.disabled = false;
      msg.innerHTML = `<div class="banner bad"><span class="grow">${esc(err.message)}</span></div>`;
    }
  });
};

const viewRevision = async (owner, n) => {
  try {
    const v = await api(`/api/history/${encodeURIComponent(owner)}/${n}`);
    openEditor(owner, v.rev.kind, { readOnly: true, content: v.content, rev: n, title: `Before: ${v.rev.why}` });
  } catch {
    toast("That version isn't available", I.warn);
  }
};
const restore = async (owner, n) => {
  if (!confirm("Put this version back? The current one stays in the history.")) return;
  try {
    const r = await post(`/api/history/${encodeURIComponent(owner)}/${n}/restore`);
    toast(r.ok === false ? "That version doesn't compile any more" : "Put back", r.ok === false ? I.warn : I.undo);
  } catch (err) {
    toast(err.message, I.warn);
  }
  refresh();
};

// --- toasts ----------------------------------------------------------------------------------------
const toast = (text, icon = I.check) => {
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `${icon}<span>${esc(text)}</span>`;
  $("#toasts").append(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 400);
  }, 2800);
};

// --- rendering -------------------------------------------------------------------------------------
const VIEWS = { today, episodes, season, agents, activity, settings };
const render = (animate) => {
  renderChrome();
  if (!S.overview) return;
  const main = $("#main");
  const y = scrollY;
  main.innerHTML = `<div class="${animate ? "view" : ""}">${VIEWS[S.tab]()}</div>`;
  if (!animate) {
    // A live update: no entrance animation, keep the scroll position.
    main.querySelectorAll(".stagger").forEach((s) => s.classList.remove("stagger"));
    scrollTo(0, y);
  }
  placeThumbs(false);
};
// A redraw that was held back while you were typing.
const flushRender = () => {
  if (!S.pendingRender || busy()) return;
  S.pendingRender = false;
  render(false);
  redrawSheet();
};
document.addEventListener("focusout", () => setTimeout(flushRender, 50));

const go = (tab) => {
  if (tab === S.tab) return scrollTo({ top: 0, behavior: "smooth" });
  S.tab = tab;
  history.replaceState(null, "", `#${tab}`);
  scrollTo(0, 0);
  render(true);
};

let refreshing = null;
const refresh = async () => {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      await load();
      if (S.sheet) {
        const d = await api(`/api/episodes/${encodeURIComponent(S.sheet.id)}`);
        const playing = $("#sheet video") && !$("#sheet video").paused;
        S.sheet = d;
        if (busy() || playing) S.pendingRender = true;
        else redrawSheet();
      }
      if (busy()) S.pendingRender = true;
      else render(false);
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
};

// --- events ----------------------------------------------------------------------------------------
const owner = () => S.sheet?.id;
document.addEventListener("click", async (e) => {
  const t = e.target.closest(
    "[data-tab],[data-open],[data-action],[data-filter],[data-sheet-tab],[data-scope],[data-edit],[data-job],[data-note-toggle],[data-note-delete],[data-view-rev],[data-restore],[data-season]",
  );
  if (!t) {
    if (e.target.id === "scrim") closeSheet();
    return;
  }
  const d = t.dataset;
  if (d.tab) return go(d.tab);
  if (d.open) return openSheet(d.open);
  if (d.season) {
    S.season = await api(`/api/seasons/${encodeURIComponent(d.season)}`);
    return render(true);
  }
  if (d.filter) {
    S.filter = d.filter;
    t.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === t));
    placeThumbs(true);
    setTimeout(() => render(true), 160);
    return;
  }
  if (d.sheetTab) {
    S.sheetTab = d.sheetTab;
    t.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === t));
    placeThumbs(true);
    setTimeout(redrawSheet, 140);
    return;
  }
  if (d.scope) {
    const c = t.closest("[data-composer]");
    c.dataset.remember = d.scope;
    c.querySelectorAll("[data-scope]").forEach((b) => b.classList.toggle("on", b === t));
    $("[data-hint]", c).textContent = SCOPES[d.scope].hint(AGENT_NAME[TARGET_AGENT[c.dataset.target]]);
    return;
  }
  if (d.edit) {
    const [o, kind] = d.edit.split("|");
    return openEditor(o, kind);
  }
  if (d.job && owner()) {
    await post("/api/jobs", { kind: d.job, owner: owner() });
    toast(d.job === "render" ? "Rendering queued" : d.job === "redirect" ? "The Director is on it" : "Checks queued", I.hourglass);
    return refresh();
  }
  if (d.noteToggle) {
    const n = [...(S.agents ?? []).flatMap((a) => a.notes)].find((x) => x.id === d.noteToggle);
    await post(`/api/notes/${encodeURIComponent(d.noteToggle)}`, { active: !(n?.active ?? true) }, "PATCH");
    return refresh();
  }
  if (d.noteDelete) {
    if (!confirm("Forget this note?")) return;
    await post(`/api/notes/${encodeURIComponent(d.noteDelete)}`, {}, "DELETE");
    toast("Forgotten", I.trash);
    return refresh();
  }
  if (d.viewRev) {
    const [o, n] = d.viewRev.split("|");
    return viewRevision(o, n);
  }
  if (d.restore) {
    const [o, n] = d.restore.split("|");
    return restore(o, n);
  }
  const a = d.action;
  if (a === "close") return closeSheet();
  if (a === "ask") {
    const c = t.closest("[data-composer]");
    const text = $("textarea", c).value.trim();
    if (!text) return $("textarea", c).focus();
    t.disabled = true;
    try {
      await post("/api/rewrite", { owner: c.dataset.owner, target: c.dataset.target, instruction: text, remember: c.dataset.remember });
      $("textarea", c).value = "";
      document.activeElement?.blur();
      const name = AGENT_NAME[TARGET_AGENT[c.dataset.target]];
      toast(c.dataset.remember === "once" ? `The ${name} is on it` : `The ${name} is on it, and will remember`, I.sparkle);
    } catch (err) {
      toast(err.message, I.warn);
    }
    t.disabled = false;
    return refresh();
  }
  if (a === "add-note") {
    const f = t.closest("[data-noteform]");
    const text = $("textarea", f).value.trim();
    if (!text) return $("textarea", f).focus();
    const sc = $("[data-note-scope]", f).value;
    const [kind, id] = sc.split(":");
    await post("/api/notes", { agent: $("[data-note-agent]", f).value, text, scope: kind === "agent" ? { kind } : { kind, id } });
    $("textarea", f).value = "";
    document.activeElement?.blur();
    toast("Noted", I.sparkle);
    return refresh();
  }
  if (a === "toggle-pause" || a === "toggle-auto") {
    const key = a === "toggle-pause" ? "paused" : "autoApprove";
    const next = !S.overview.control[key];
    S.overview.control[key] = next; // feels instant; the server confirms
    render(false);
    await post("/api/control", { [key]: next });
    toast(key === "paused" ? (next ? "Pipeline paused" : "Pipeline resumed") : next ? "Approving automatically" : "You approve each episode", key === "paused" ? (next ? I.pause : I.play) : I.check);
    return refresh();
  }
  if (a === "save-gh-key") {
    try {
      localStorage.setItem(GH_KEY, ($("[data-gh-key]")?.value || "").trim());
      toast("Key saved on this device", I.check);
    } catch {
      toast("This browser won't keep the key", I.warn);
    }
    return;
  }
  if (a === "toggle-producing") {
    const next = !S.overview.control.producing;
    S.overview.control.producing = next;
    render(false);
    await post("/api/control", { producing: next });
    toast(next ? "Making episodes automatically" : "Stopped making new episodes", next ? I.wand : I.pause);
    return refresh();
  }
  if (a === "buffer-up" || a === "buffer-down") {
    const n = Math.min(30, Math.max(1, S.overview.control.buffer + (a === "buffer-up" ? 1 : -1)));
    S.overview.control.buffer = n;
    render(false);
    await post("/api/control", { buffer: n });
    return refresh();
  }
  if (a === "plan-season") {
    const book = Number($("[data-next-book]")?.value);
    t.disabled = true;
    try {
      await post("/api/jobs", { kind: "season", book });
      toast("The Showrunner is reading the book", I.sparkle);
    } catch (err) {
      toast(err.message, I.warn);
    }
    return refresh();
  }
  if ((a === "approve" || a === "reject") && owner()) {
    await post(`/api/episodes/${encodeURIComponent(owner())}/${a}`);
    toast(a === "approve" ? "Approved" : "Rejected", a === "approve" ? I.check : I.x);
    return refresh();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const layer = $(".editor-layer");
  if (layer) return layer.remove(), flushRender();
  closeSheet();
});
addEventListener("scroll", () => $("#navbar").classList.toggle("show", scrollY > 54), { passive: true });
addEventListener("resize", () => placeThumbs(false));

// Countdowns tick without re-rendering anything.
setInterval(() => document.querySelectorAll("[data-countdown]").forEach((el) => (el.textContent = countdown(el.dataset.countdown))), 1000);

// Live: the server says when something changed. In the GitHub studio, the
// snapshot's version file is checked every 30 seconds instead.
const connect = () => {
  if (STUDIO) {
    const check = async () => {
      try {
        const v = await (await fetch(`data/version.json?t=${Date.now()}`, { cache: "no-store" })).json();
        S.live = true;
        if (v.at !== S.version) {
          const first = !S.version;
          S.version = v.at;
          if (!first) refresh();
        }
      } catch {
        S.live = false;
      }
      renderChrome();
    };
    check();
    setInterval(check, 30_000);
    return;
  }
  const es = new EventSource("/api/stream");
  es.onopen = () => {
    S.live = true;
    renderChrome();
  };
  es.onmessage = () => refresh();
  es.onerror = () => {
    S.live = false;
    renderChrome();
  };
};

(async () => {
  renderChrome();
  try {
    await load();
    render(true);
  } catch (err) {
    $("#main").innerHTML = `<div class="empty">${I.warn}<div>Can't reach the pipeline (${esc(err.message)}).</div></div>`;
  }
  // ?still: a fixed snapshot (screenshots); otherwise stay live.
  if (!STILL) connect();
  // Deep links: /?open=Ep02-Notes, /?open=Ep02-Notes&tab=screenplay
  const q = new URLSearchParams(location.search);
  if (q.get("open")) openSheet(q.get("open"), q.get("tab") ?? "watch");
  if (q.get("edit")) {
    const [o, kind] = q.get("edit").split("|");
    setTimeout(() => openEditor(o, kind), 400);
  }
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && refresh());
})();
