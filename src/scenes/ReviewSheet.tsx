import { useMemo } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { compileEpisode } from "../director/episode";
import { episodes } from "../episodes";
import { EpisodeView } from "./EpisodeView";
import { SANS } from "../lib/fonts";

export const SHEET = { cols: 3, rows: 3, cellW: 360, cellH: 640, label: 46 };

// Contact sheet for reviewing an episode: 9 real frames (rendered at full
// resolution, shown at a third), each labelled with its frame, shot and line.
// scripts/review.ts picks the frames: the start, middle and end of every shot.
export const ReviewSheet: React.FC<{ episodeId: string; frames: number[]; labels: string[] }> = ({ episodeId, frames, labels }) => {
  const { fps } = useVideoConfig();
  const e = useMemo(() => compileEpisode(episodes.find((x) => x.id === episodeId)!), [episodeId]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#111", flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start" }}>
      {frames.map((f, i) => (
        <div key={i} style={{ width: SHEET.cellW, height: SHEET.cellH + SHEET.label, position: "relative", overflow: "hidden" }}>
          <div style={{ width: 1080, height: 1920, transform: `scale(${SHEET.cellW / 1080})`, transformOrigin: "0 0", position: "absolute", top: SHEET.label }}>
            <EpisodeView e={e} frame={f} fps={fps} width={1080} height={1920} />
          </div>
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: SHEET.label, padding: "4px 8px", fontFamily: SANS, fontSize: 15, lineHeight: 1.25, color: "#ffe9b0", background: "#222", overflow: "hidden" }}>
            {labels[i]}
          </div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
