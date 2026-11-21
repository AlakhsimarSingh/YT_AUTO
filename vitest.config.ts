import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Episode QA samples every frame of every scene (camera searches
    // included), which takes longer than vitest's 5s default.
    testTimeout: 60_000,
  },
});
