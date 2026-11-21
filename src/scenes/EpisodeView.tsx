import { AbsoluteFill, interpolate } from "remotion";
import { Character } from "../characters/Character";
import { sceneAt, type EpisodeCompiled } from "../director/episode";
import { END_CARD_SECONDS } from "../director/timing";
import { CameraRig, Stage } from "../engine/Stage";
import { palettes } from "../lib/palette";
import { Environment } from "../world/Environment";
import { sets } from "../world/locations/sets";
import { Pigeons } from "../world/Pigeons";
import { PostFX } from "../world/PostFX";
import { Rain } from "../world/Rain";
import { Captions } from "./Captions";
import { SERIF } from "../lib/fonts";



// One frame of an episode: the 3D scene plus captions and the end
// card. Used by the episode video and by the review contact sheets.
export const EpisodeView: React.FC<{ e: EpisodeCompiled; frame: number; fps: number; width?: number; height?: number }> = ({ e, frame, fps, width, height }) => {
  const { c, local } = sceneAt(e, frame);
  const cam = c.camera(local);
  const palette = palettes[c.episode.time ?? "golden"];
  const Set = sets[c.episode.location.id];
  const endFrom = e.frames - Math.round(END_CARD_SECONDS * fps);
  const card = interpolate(frame, [endFrom, endFrom + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeIn = interpolate(frame, [0, 10], [1, 0], { extrapolateRight: "clamp" });
  // A hard ending: from here the picture is black (the sting and end card play over it).
  const black = c.blackFrom !== undefined && local >= c.blackFrom;

  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1210" }}>
      {!black && (
      <Stage width={width} height={height}>
        <CameraRig pos={cam.pos} look={cam.look} roll={cam.roll} fov={cam.fov} />
        <Environment palette={palette} />
        <Set palette={palette} frame={local} fps={fps} hidden={(prop) => c.hidden(prop, local)} writing={(prop) => c.writing(prop, local)} camera={cam.pos} />
        {c.actors.map((a) => (
          <Character key={a.id} look={a.look} pose={a.pose(local)} />
        ))}
        {c.extras.map((x) => (
          <Character key={x.id} look={x.look} pose={x.pose(local)} />
        ))}
        <Pigeons flock={c.pigeons} frame={local} />
        {palette.light.rain > 0 && <Rain frame={local} fps={fps} around={cam.pos} amount={palette.light.rain} />}
        <PostFX
          focusTarget={cam.focus}
          focusRange={cam.focusRange}
          bokehScale={cam.bokeh}
          saturation={palette.grade.saturation}
          contrast={palette.grade.contrast}
          bloom={palette.grade.bloom}
          vignette={palette.grade.vignette}
        />
      </Stage>
      )}
      {black && <AbsoluteFill style={{ backgroundColor: "#000" }} />}

      <Captions subs={e.subtitles} frame={frame} />

      {card > 0 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", background: `rgba(20,12,8,${card * 0.45})` }}>
          <div style={{ opacity: card, transform: `translateY(${(1 - card) * 16}px)`, textAlign: "center" }}>
            <div style={{ fontFamily: SERIF, fontSize: 104, color: "#fff6e8", letterSpacing: 5, textShadow: "0 4px 28px rgba(80,30,10,0.6)" }}>
              Willowmere
            </div>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 44, color: "#ffe2bd", marginTop: 14 }}>
              Part {e.episode.part} · {e.episode.title}
            </div>
            {e.episode.endCard && (
              <div style={{ fontFamily: SERIF, fontSize: 38, color: "#ffd59a", marginTop: 46, letterSpacing: 2 }}>{e.episode.endCard}</div>
            )}
          </div>
        </AbsoluteFill>
      )}

      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fadeIn }} />
    </AbsoluteFill>
  );
};
