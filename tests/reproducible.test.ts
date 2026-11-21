import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Everything on screen must come out the same on any machine, every time.
// See docs/REPRODUCING.md.

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : /\.tsx?$/.test(f) ? [join(dir, f)] : []));
const sources = walk("src").map((file) => ({ file, text: readFileSync(file, "utf8") }));
// Comments may mention these; only code counts.
const code = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("reproducible by construction", () => {
  it("nothing random or clock-based: all randomness is seeded (mulberry32)", () => {
    const bad = sources.filter((s) => /Math\.random|Date\.now|new Date\(|performance\.now/.test(code(s.text))).map((s) => s.file);
    expect(bad).toEqual([]);
  });

  it("no system fonts: text uses the fonts bundled in public/fonts (src/lib/fonts.tsx)", () => {
    const SYSTEM = /Georgia|Segoe|Trebuchet|Helvetica|Arial|Consolas|Times New Roman|Comic Sans|Verdana|Calibri/;
    const bad = sources.filter((s) => !s.file.endsWith("fonts.tsx") && SYSTEM.test(code(s.text))).map((s) => s.file);
    expect(bad).toEqual([]);
  });

  it("every bundled font exists and is in the asset lock", () => {
    const fonts = [...readFileSync("src/lib/fonts.tsx", "utf8").matchAll(/"([\w-]+\.ttf)"/g)].map((m) => m[1]);
    const lock = JSON.parse(readFileSync("assets.lock.json", "utf8")) as Record<string, string>;
    expect(fonts.length).toBeGreaterThan(0);
    expect(fonts.filter((f) => !existsSync(`public/fonts/${f}`) || !lock[`public/fonts/${f}`])).toEqual([]);
  });

  it("the voice tools load pinned model versions, not whatever is newest", () => {
    const models = readFileSync("tools/tts/models.py", "utf8");
    expect([...models.matchAll(/\("[\w./-]+", "([0-9a-f]{40})"\)/g)]).toHaveLength(2);
    expect(readFileSync("tools/tts/chatterbox_job.py", "utf8")).not.toMatch(/from_pretrained/);
    expect(readFileSync("tools/tts/transcribe.py", "utf8")).toMatch(/whisper_dir\(\)/);
  });
});
