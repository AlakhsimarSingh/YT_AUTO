import { describe, expect, it } from "vitest";
import { headCoverage, headHeight, HEAD_WIDTH, OTS_MAX_COVERAGE } from "../src/director/camera";
import { compileEpisode, sceneAt } from "../src/director/episode";
import { episodes } from "../src/episodes";

// Over-the-shoulder shots: the near head is a shoulder at the edge of the
// frame, never a black blob across half the picture (Ep04's first cut was).
describe.each(episodes.map((e) => [e.id, e] as const))("%s framing", (_id, ep) => {
  it("over-the-shoulder shots keep the near head small", () => {
    const e = compileEpisode(ep);
    let worst = 0;
    let where = "";
    for (let f = 0; f < e.frames; f += 3) {
      const { c, local } = sceneAt(e, f);
      const cam = c.camera(local);
      if (cam.shot !== "ots") continue;
      const over = c.actors.find((a) => a.id === cam.subjects[0]);
      if (!over) continue;
      const p = over.pose(local).position;
      const cover = headCoverage(cam.pos, cam.look, [p[0], p[1] + headHeight(over.look) - 0.1, p[2]], HEAD_WIDTH * over.look.build.head, cam.fov, 9 / 16);
      if (cover > worst) [worst, where] = [cover, `frame ${f} (${(f / 30).toFixed(1)}s), over ${over.id}`];
    }
    expect(worst, `the near head fills ${Math.round(worst * 100)}% of the width at ${where}`).toBeLessThanOrEqual(OTS_MAX_COVERAGE + 0.03);
  });
});
