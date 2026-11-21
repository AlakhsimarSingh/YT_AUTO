import { useMemo } from "react";
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { EpisodeAudio } from "../audio/EpisodeAudio";
import { compileEpisode, type EpisodeCompiled } from "../director/episode";
import { CameraRig, Stage } from "../engine/Stage";
import { episodes } from "../episodes";
import { SERIF } from "../lib/fonts";
import { palettes, type Palette } from "../lib/palette";
import type { Vec3 } from "../world/layout";
import { Environment } from "../world/Environment";
import { GardenSet } from "../world/locations/GardenSet";
import { SquareSet } from "../world/locations/SquareSet";
import { PostFX } from "../world/PostFX";
import { EpisodeView } from "./EpisodeView";

// The channel's look, made from the show itself: Willowmere is the village,
// and every story is one of its houses. `npm run render:brand` renders all of it.

export const TAGLINE = "Every house is keeping something.";

const Scene: React.FC<{ palette: Palette; pos: Vec3; look: Vec3; fov: number; set: "garden" | "square" }> = ({ palette, pos, look, fov, set }) => (
  <Stage>
    <CameraRig pos={pos} look={look} fov={fov} />
    <Environment palette={palette} />
    {set === "garden" ? <GardenSet palette={palette} frame={40} fps={30} /> : <SquareSet palette={palette} frame={40} fps={30} />}
    <PostFX
      focusTarget={look}
      focusRange={8}
      bokehScale={1.4}
      saturation={palette.grade.saturation}
      contrast={palette.grade.contrast}
      bloom={palette.grade.bloom}
      vignette={palette.grade.vignette}
    />
  </Stage>
);

// Profile picture (800 x 800, shown as a small circle): Gran's cottage at
// golden hour, door in the middle, both windows lit. No words: at that size
// a lit window reads, letters don't.
export const ProfilePicture: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1a1210" }}>
    <Scene palette={palettes.golden} set="garden" pos={[0, 1.45, 2.6]} look={[0, 1.45, -3.4]} fov={40} />
  </AbsoluteFill>
);

// YouTube banner (2560 x 1440). YouTube shows the full image on TVs, a
// 2560 x 423 strip on desktop and only the middle 1546 x 423 on phones: the
// name and the line sit inside that middle, over the square at golden hour.
export const BANNER_SAFE = { w: 1546, h: 423 };
export const ChannelBanner: React.FC = () => {
  const { height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1210" }}>
      <Scene palette={palettes.golden} set="square" pos={[1.2, 3.2, 13.5]} look={[0.6, 2.0, -3.0]} fov={30} />
      {/* a soft dark band behind the words, so they read over the busy square */}
      <AbsoluteFill
        style={{
          top: (height - BANNER_SAFE.h) / 2 - 60,
          height: BANNER_SAFE.h + 120,
          background: "linear-gradient(to bottom, rgba(20,12,8,0) 0%, rgba(20,12,8,0.68) 30%, rgba(20,12,8,0.68) 70%, rgba(20,12,8,0) 100%)",
        }}
      />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: BANNER_SAFE.w, height: BANNER_SAFE.h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
          <div style={{ fontFamily: SERIF, fontSize: 168, color: "#fff6e8", letterSpacing: 8, textShadow: "0 6px 36px rgba(80,30,10,0.7)", lineHeight: 1 }}>Willowmere</div>
          <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 54, color: "#ffe2bd", marginTop: 26, textShadow: "0 3px 18px rgba(0,0,0,0.6)" }}>{TAGLINE}</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// --- the channel trailer -------------------------------------------------------
// The best moments of each episode, cut straight from the episodes themselves
// (picture, voices, captions, score). Each cut is found by its line, so it
// follows the episodes if their timing changes.

type Cut = { ep: string; line: string; nth?: number; before?: number; after?: number; offset?: number; seconds?: number };

export const TRAILER_CUTS: Cut[] = [
  { ep: "Ep00-Unplayed", line: "Come home when you're tired, love.", before: 0.3, after: 0.3 }, // over the city, in the rain
  { ep: "Ep00-Unplayed", line: "Sure. Why not." },
  { ep: "Ep00-Unplayed", line: "I'm tired, Gran." },
  { ep: "Ep00-Unplayed", line: "Oh. You've got her face." },
  { ep: "Ep01-ThirtyDays", line: "But your gran said she'd never sell." },
  { ep: "Ep01-ThirtyDays", line: "Your gran would have laughed at that.", offset: 7.1, seconds: 2.1 }, // the note on the door
  { ep: "Ep02-Notes", line: "These aren't for her. They're for me." },
  { ep: "Ep02-Notes", line: "Don't sell it to them." },
  { ep: "Ep03-Stolen", line: "And I know who took it." },
  { ep: "Ep03-Stolen", line: "Fine. I ate it." },
  { ep: "Ep03-Stolen", line: "It's easier to be robbed than to be broke." },
  { ep: "Ep03-Stolen", line: "You must be Mira.", after: 0 },
  { ep: "Ep03-Stolen", line: "I hear you've got a cottage to sell.", before: 0, after: 1.0 }, // to black, and the sting
];
export const TRAILER_CARD_SECONDS = 4;

type Resolved = { e: EpisodeCompiled; from: number; frames: number };

export const resolveTrailer = (fps = 30): { cuts: Resolved[]; frames: number } => {
  const compiled = new Map<string, EpisodeCompiled>();
  const get = (id: string) => {
    if (!compiled.has(id)) {
      const ep = episodes.find((x) => x.id === id);
      if (!ep) throw new Error(`Trailer: no episode "${id}"`);
      compiled.set(id, compileEpisode(ep));
    }
    return compiled.get(id)!;
  };
  const cuts = TRAILER_CUTS.map((c) => {
    const e = get(c.ep);
    const subs = e.subtitles.filter((s) => s.text.includes(c.line));
    const s = subs[c.nth ?? 0];
    if (!s) throw new Error(`Trailer: "${c.line}" isn't a line in ${c.ep}`);
    const from = c.offset !== undefined ? s.to + Math.round(c.offset * fps) : s.from - Math.round((c.before ?? 0.35) * fps);
    const to = c.seconds !== undefined ? from + Math.round(c.seconds * fps) : s.to + Math.round((c.after ?? 0.3) * fps);
    return { e, from: Math.max(0, from), frames: Math.min(e.frames, to) - Math.max(0, from) };
  });
  return { cuts, frames: cuts.reduce((n, c) => n + c.frames, 0) + TRAILER_CARD_SECONDS * fps };
};

const TrailerCut: React.FC<{ c: Resolved }> = ({ c }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <EpisodeView e={c.e} frame={c.from + frame} fps={fps} />
      {/* the episode's own sound, from the same moment */}
      <Sequence from={-c.from} layout="none">
        <EpisodeAudio e={c.e} />
      </Sequence>
    </AbsoluteFill>
  );
};

const TitleCard: React.FC<{ theme: EpisodeCompiled }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = interpolate(frame, [6, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const themeFrom = theme.frames - TRAILER_CARD_SECONDS * fps; // the Willowmere theme under an episode's end card
  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0706", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
      <div style={{ opacity: k, transform: `translateY(${(1 - k) * 16}px)` }}>
        <div style={{ fontFamily: SERIF, fontSize: 124, color: "#fff6e8", letterSpacing: 6 }}>Willowmere</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 50, color: "#ffe2bd", marginTop: 24, padding: "0 90px" }}>{TAGLINE}</div>
        <div style={{ fontFamily: SERIF, fontSize: 40, color: "#ffd59a", marginTop: 70, letterSpacing: 2 }}>Start with Part 0 · Unplayed</div>
      </div>
      <Sequence from={-themeFrom} layout="none">
        <EpisodeAudio e={theme} />
      </Sequence>
    </AbsoluteFill>
  );
};

export const Trailer: React.FC = () => {
  const { fps } = useVideoConfig();
  const { cuts } = useMemo(() => resolveTrailer(fps), [fps]);
  const theme = useMemo(() => compileEpisode(episodes[0]), []);
  let at = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {cuts.map((c, i) => {
        const from = at;
        at += c.frames;
        return (
          <Sequence key={i} from={from} durationInFrames={c.frames}>
            <TrailerCut c={c} />
          </Sequence>
        );
      })}
      <Sequence from={at} durationInFrames={TRAILER_CARD_SECONDS * fps}>
        <TitleCard theme={theme} />
      </Sequence>
    </AbsoluteFill>
  );
};
