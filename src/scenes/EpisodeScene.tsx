import { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { EpisodeAudio } from "../audio/EpisodeAudio";
import { compileEpisode } from "../director/episode";
import { episodes } from "../episodes";
import { EpisodeView } from "./EpisodeView";

export const EpisodeScene: React.FC<{ episodeId: string }> = ({ episodeId }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = useMemo(() => {
    const ep = episodes.find((x) => x.id === episodeId);
    if (!ep) throw new Error(`No episode "${episodeId}"`);
    return compileEpisode(ep);
  }, [episodeId]);

  return (
    <AbsoluteFill>
      <EpisodeView e={e} frame={frame} fps={fps} />
      <EpisodeAudio e={e} />
    </AbsoluteFill>
  );
};
