import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Episode QA samples every frame of every scene (camera searches
    // included), which takes longer than vitest's 5s default.
    testTimeout: 60_000,
    // A failing check prints everything it found, never "[ …(3) ]": the
    // automated Director reads these messages to fix its scripts, and it
    // can't fix what it isn't shown.
    chaiConfig: { truncateThreshold: 0 },
  },
});
