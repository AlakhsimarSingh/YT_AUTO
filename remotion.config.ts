import { Config } from "@remotion/cli/config";

// WebGL needs a real GPU backend in headless Chromium on Windows. A server
// without a GPU (the Oracle ARM machine) renders in software instead:
// REMOTION_GL=swangle (set by deploy/oracle/setup.sh).
Config.setChromiumOpenGlRenderer((process.env.REMOTION_GL as "angle" | "swangle" | undefined) ?? "angle");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setCrf(16);
// One browser tab per two cores, at least two.
Config.setConcurrency(Number(process.env.REMOTION_CONCURRENCY ?? 2));
