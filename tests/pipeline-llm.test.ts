import { createServer, type Server } from "node:http";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The LLM client must survive free-tier limits by waiting, never by failing.
// A fake OpenAI-compatible server plays the part of the API, and a fake
// clock makes hours of waiting take no time.

let server: Server;
let replies: { status: number; body: unknown; headers?: Record<string, string> }[] = [];
let seen = 0;

beforeAll(async () => {
  server = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      seen++;
      const r = replies.shift() ?? { status: 200, body: { choices: [{ message: { content: "ok" } }] } };
      res.writeHead(r.status, { "content-type": "application/json", ...(r.headers ?? {}) });
      res.end(JSON.stringify(r.body));
    });
  });
  await new Promise<void>((ok) => server.listen(0, ok));
  const port = (server.address() as { port: number }).port;
  process.env.LLM_BASE_URL = `http://127.0.0.1:${port}/v1`;
  process.env.LLM_API_KEY = "test-key";
  process.env.LLM_SMART_PER_DAY = "2";
  process.env.LLM_SMART_PER_MINUTE = "60";
});
afterAll(() => server.close());

const fakeClock = (start: number) => {
  let t = start;
  const waits: string[] = [];
  return { clock: { now: () => t, sleep: async (ms: number) => void (t += ms) }, waits, onWait: (why: string) => waits.push(why) };
};
const ok = (content: string) => ({ status: 200, body: { choices: [{ message: { content } }] } });

describe("the LLM client waits out free-tier limits", () => {
  it("retries a rate-limited request after the delay the server asks for", async () => {
    const { createLlm } = await import("../pipeline/llm");
    const dir = mkdtempSync(join(tmpdir(), "llm-"));
    const f = fakeClock(Date.UTC(2026, 10, 17, 20, 0, 0));
    replies = [{ status: 429, body: { error: { details: [{ retryDelay: "37s" }] } } }, ok("hello")];
    seen = 0;
    const llm = createLlm({ clock: f.clock, quotaPath: join(dir, "q.json"), logPath: join(dir, "log.jsonl"), onWait: f.onWait });
    expect(await llm.chat("smart", [{ role: "user", content: "hi" }])).toBe("hello");
    expect(seen).toBe(2);
    expect(f.waits.some((w) => w.includes("rate limited"))).toBe(true);
    expect(readFileSync(join(dir, "log.jsonl"), "utf8")).toContain('"tier":"smart"');
  });

  it("waits for the daily reset (midnight Pacific) when the budget is spent", async () => {
    const { createLlm } = await import("../pipeline/llm");
    const dir = mkdtempSync(join(tmpdir(), "llm-"));
    const start = Date.UTC(2026, 10, 17, 20, 0, 0); // noon Pacific
    const f = fakeClock(start);
    const llm = createLlm({ clock: f.clock, quotaPath: join(dir, "q.json"), logPath: join(dir, "log.jsonl"), onWait: f.onWait });
    for (let i = 0; i < 3; i++) await llm.chat("smart", [{ role: "user", content: "hi" }]); // budget is 2
    expect(f.waits.some((w) => w.includes("daily budget"))).toBe(true);
    // The third call had to wait until after midnight Pacific (08:00 UTC next day).
    expect(f.clock.now()).toBeGreaterThanOrEqual(Date.UTC(2026, 10, 18, 8, 0, 0));
  });

  it("asks again when a reply that must be JSON isn't", async () => {
    const { createLlm } = await import("../pipeline/llm");
    const dir = mkdtempSync(join(tmpdir(), "llm-"));
    const f = fakeClock(Date.UTC(2026, 10, 17, 20, 0, 0));
    replies = [ok("Sure! Here it is: not json"), ok('```json\n{"title": "Notes"}\n```')];
    const llm = createLlm({ clock: f.clock, quotaPath: join(dir, "q.json"), logPath: join(dir, "log.jsonl") });
    const v = await llm.json("bulk", [{ role: "user", content: "title?" }], (x) => {
      if (typeof (x as { title?: unknown }).title !== "string") throw new Error("needs a title");
      return x as { title: string };
    });
    expect(v.title).toBe("Notes");
  });
});

describe("model thinking is never taken as the answer", () => {
  it("strips Gemma's <thought> block (and <think>), keeping the answer", async () => {
    const { stripThinking } = await import("../pipeline/llm");
    expect(stripThinking('<thought>*   User request: "Reply with exactly..."\n</thought>\nWillowmere is listening.')).toBe("Willowmere is listening.");
    expect(stripThinking("<think>hmm</think>ok")).toBe("ok");
    expect(stripThinking("<thought>cut off mid-way")).toBe("");
    expect(stripThinking("plain answer")).toBe("plain answer");
  });
});
