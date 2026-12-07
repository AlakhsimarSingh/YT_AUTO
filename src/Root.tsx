import { Composition } from "remotion";
import { withFonts } from "./lib/fonts";
import { ChannelBanner, ProfilePicture, resolveTrailer, Trailer } from "./scenes/Brand";
import { CastLineup } from "./scenes/CastLineup";
import { compileEpisode } from "./director/episode";
import { episodes } from "./episodes";
import { CastPortraits } from "./scenes/CastPortraits";
import { EpisodeScene } from "./scenes/EpisodeScene";
import { DURATION as LINEUP_DURATION } from "./scenes/castLineup.timeline";
import { Expressions } from "./scenes/Expressions";
import { LookBook } from "./scenes/LookBook";
import { ReviewSheet, SHEET } from "./scenes/ReviewSheet";
import { VibeTest } from "./scenes/VibeTest";
import { SetBook, setBookSize, type SetBookProps } from "./scenes/SetBook";
import { DURATION as VIBE_DURATION } from "./scenes/vibeTest.timeline";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="VibeTest" component={withFonts(VibeTest)} durationInFrames={VIBE_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="CastLineup" component={withFonts(CastLineup)} durationInFrames={LINEUP_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Expressions" component={withFonts(Expressions)} durationInFrames={20} fps={30} width={1080} height={1080} />
      <Composition
        id="ReviewSheet"
        component={withFonts(ReviewSheet)}
        durationInFrames={1}
        fps={30}
        width={SHEET.cols * SHEET.cellW}
        height={SHEET.rows * (SHEET.cellH + SHEET.label)}
        defaultProps={{ episodeId: episodes[0].id, frames: [0], labels: [""] }}
      />
      <Composition id="LookBook" component={withFonts(LookBook)} durationInFrames={30} fps={30} width={1080} height={1920} />
      <Composition
        id="SetBook"
        component={withFonts(SetBook)}
        durationInFrames={30}
        fps={30}
        width={1620}
        height={1920}
        defaultProps={{ location: "bridge" } as SetBookProps}
        calculateMetadata={({ props }) => ({ ...setBookSize(props.location, props.times) })}
      />
      <Composition id="CastPortraits" component={withFonts(CastPortraits)} durationInFrames={20} fps={30} width={1920} height={1280} />
      {/* The channel: profile picture, banner and trailer (npm run render:brand) */}
      <Composition id="ProfilePicture" component={withFonts(ProfilePicture)} durationInFrames={1} fps={30} width={800} height={800} />
      <Composition id="ChannelBanner" component={withFonts(ChannelBanner)} durationInFrames={1} fps={30} width={2560} height={1440} />
      <Composition id="Trailer" component={withFonts(Trailer)} durationInFrames={resolveTrailer(30).frames} fps={30} width={1080} height={1920} />
      {/* One vertical composition per episode in src/episodes/index.ts */}
      {episodes.map((ep) => (
        <Composition
          key={ep.id}
          id={ep.id}
          component={withFonts(EpisodeScene)}
          defaultProps={{ episodeId: ep.id }}
          durationInFrames={compileEpisode(ep).frames}
          fps={ep.fps ?? 30}
          width={1080}
          height={1920}
        />
      ))}
    </>
  );
};
