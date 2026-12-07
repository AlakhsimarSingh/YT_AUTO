// The one way the pipeline talks to a language model. Free tiers are tight
// (Gemini Flash: about 20 requests a day), so instead of failing, it waits:
//   - for the per-minute pace (minimum gap between requests)
//   - for the daily budget to refresh (Google resets at midnight Pacific)
//   - for a rate-limit reply (429) to clear, as long as the server asks
// Every call is counted in pipeline/state/quota.json and logged to
// pipeline/state/llm-log.jsonl (the dashboard reads both).
//
// Any OpenAI-compatible endpoint works: the local freellmapi router
// (http://localhost:3001/v1), or Google's own endpoint directly
// (https://generativelanguage.googleapis.com/v1beta/openai).

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { config, type Tier } from "./config";

// Some models (Gemma) put their private reasoning into the reply itself, as
// <thought>...</thought> (or <think>). Only what comes after it is the answer.
export const stripThinking = (text: string): string => {
  const out = text.replace(/<(thought|think|thinking)>[\s\S]*?<\/\1>/gi, "");
  // Unclosed (cut off): an opening tag with no answer after it is all thinking.
  return /^\s*<(thought|think|thinking)>/i.test(out) ? "" : out.trim();
};

export type Message ={ role: "system" | "user" | "assistant"; content: string };
export type Clock = { now: () => number; sleep: (ms: number) => Promise<void> };
export const realClock: Clock = { now: () => Date.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };

const STATE = "pipeline/state";
const QUOTA = `${STATE}/quota.json`;
const LOG = `${STATE}/llm-log.jsonl`;

// The quota day is Google's: midnight to midnight, Pacific time.
const pacific = (t: number) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(t))
      .map((p) => [p.type, p.value]),
  );
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const elapsed = (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000;
  return { day, msToMidnight: 86_400_000 - elapsed };
};

type Quota = Record<Tier, { day: string; used: number; last: number }>;
const readQuota = (path: string): Quota => {
  const blank = { day: "", used: 0, last: 0 };
  if (!existsSync(path)) return { smart: { ...blank }, bulk: { ...blank } };
  return { smart: { ...blank }, bulk: { ...blank }, ...JSON.parse(readFileSync(path, "utf8")) };
};
const writeJson = (path: string, v: unknown) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(v, null, 1));
};

export class LlmError extends Error {}
// Not an error: the free quota is used up and the wait is too long to sit
// through here (on GitHub's runners a job can't sleep for hours). The job
// goes back in the queue and a later run carries on.
export class WaitLater extends Error {
  constructor(
    readonly why: string,
    readonly until: Date,
  ) {
    super(`Waiting until ${until.toISOString()}: ${why}`);
  }
}

// How long a rate-limited reply asks us to wait: Retry-After, or Google's
// "retryDelay": "37s" in the error body.
export const retryDelayMs = (headers: Headers, body: string): number | null => {
  const ra = headers.get("retry-after");
  if (ra && !Number.isNaN(Number(ra))) return Number(ra) * 1000;
  const m = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  return m ? Math.ceil(Number(m[1]) * 1000) : null;
};

export type LlmOptions = { clock?: Clock; quotaPath?: string; logPath?: string; onWait?: (why: string, ms: number) => void };

export const createLlm = ({ clock = realClock, quotaPath = QUOTA, logPath = LOG, onWait = () => {} }: LlmOptions = {}) => {
  const waitFor = async (why: string, ms: number) => {
    onWait(why, ms);
    await clock.sleep(ms);
  };

  // Blocks until this tier may make one more request, then counts it.
  const take = async (tier: Tier) => {
    const t = config.tiers[tier];
    for (;;) {
      const q = readQuota(quotaPath);
      const now = clock.now();
      const { day, msToMidnight } = pacific(now);
      const s = q[tier].day === day ? q[tier] : { day, used: 0, last: q[tier].last };
      if (s.used >= t.perDay) {
        await waitFor(`${tier}: daily budget of ${t.perDay} used; waiting for the reset at midnight Pacific`, msToMidnight + 60_000);
        continue;
      }
      const gap = 60_000 / t.perMinute - (now - s.last);
      if (gap > 0) {
        await waitFor(`${tier}: pacing (${t.perMinute}/min)`, gap);
        continue;
      }
      q[tier] = { day, used: s.used + 1, last: now };
      writeJson(quotaPath, q);
      return;
    }
  };

  const chat = async (tier: Tier, messages: Message[], { temperature = 0.7, purpose = "" } = {}): Promise<string> => {
    const t = config.tiers[tier];
    // No key: say so at once, rather than retrying a dead connection for hours.
    if (!config.apiKey) throw new LlmError("No AI key yet: add LLM_API_KEY to pipeline/.env (see pipeline/.env.example)");
    for (let attempt = 0; ; attempt++) {
      await take(tier);
      const started = clock.now();
      let res: Response;
      try {
        res = await fetch(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
          body: JSON.stringify({ model: t.model, messages, temperature }),
        });
      } catch (e) {
        if (attempt >= config.maxRetries) throw new LlmError(`${tier}: can't reach ${config.baseUrl} (${String(e)})`);
        await waitFor(`${tier}: network error, retrying`, Math.min(600_000, 5_000 * 2 ** attempt));
        continue;
      }
      const body = await res.text();
      if (res.status === 429 || res.status >= 500) {
        if (attempt >= config.maxRetries) throw new LlmError(`${tier}: gave up after ${attempt + 1} tries (${res.status}): ${body.slice(0, 300)}`);
        await waitFor(`${tier}: ${res.status === 429 ? "rate limited" : `server error ${res.status}`}`, retryDelayMs(res.headers, body) ?? Math.min(600_000, 10_000 * 2 ** attempt));
        continue;
      }
      if (!res.ok) throw new LlmError(`${tier} (${t.model}): ${res.status} ${body.slice(0, 500)}`);
      const json = JSON.parse(body) as { choices?: { message?: { content?: string } }[]; usage?: Record<string, number> };
      const text = json.choices?.[0]?.message?.content;
      if (typeof text !== "string") throw new LlmError(`${tier}: no text in the reply: ${body.slice(0, 300)}`);
      mkdirSync(dirname(logPath), { recursive: true });
      appendFileSync(logPath, `${JSON.stringify({ at: new Date(started).toISOString(), tier, model: t.model, purpose, ms: clock.now() - started, usage: json.usage ?? null })}\n`);
      return stripThinking(text);
    }
  };

  // A reply that must be JSON: parsed, and asked again (with the error) if it isn't.
  const json = async <T>(tier: Tier, messages: Message[], check: (v: unknown) => T, opts: { purpose?: string; tries?: number } = {}): Promise<T> => {
    const convo = [...messages];
    for (let i = 0; ; i++) {
      const text = await chat(tier, convo, { temperature: 0.4, purpose: opts.purpose });
      try {
        const raw = text.replace(/^[\s\S]*?```(?:json)?\s*/, "").replace(/```[\s\S]*$/, "").trim() || text;
        return check(JSON.parse(raw.startsWith("{") || raw.startsWith("[") ? raw : text));
      } catch (e) {
        if (i + 1 >= (opts.tries ?? 3)) throw new LlmError(`${opts.purpose ?? tier}: no valid JSON after ${i + 1} tries: ${String(e)}`);
        convo.push({ role: "assistant", content: text }, { role: "user", content: `That wasn't valid: ${String(e)}. Reply with the JSON only.` });
      }
    }
  };

  return { chat, json };
};

export type Llm = ReturnType<typeof createLlm>;
