import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { cast, type CastId } from "../characters/cast";
import { Character } from "../characters/Character";
import { restPose } from "../characters/expressions";
import { CameraRig, Stage } from "../engine/Stage";
import { palettes, type TimeOfDay } from "../lib/palette";
import { SERIF } from "../lib/fonts";
import { Environment } from "../world/Environment";
import { LOCATIONS } from "../world/locations";
import { sets } from "../world/locations/sets";
import { PostFX } from "../world/PostFX";
import { Rain } from "../world/Rain";

// Review sheet for a set: every one of its wide cameras, at two times of
// day, with people standing on its marks. Used to check a new set before
// any episode uses it (npm run render:set -- <location id>).
export const SETBOOK = { cellW: 540, cellH: 960, label: 0 };
export type SetBookProps = { location: string; times?: TimeOfDay[]; people?: { id: CastId; mark: string }[] };

export const setBookSize = (location: string, times: TimeOfDay[] = ["golden", "blue"]) => {
  const l = LOCATIONS.find((x) => x.location.id === location)?.location;
  const cams = l ? Object.keys(l.cameras).length : 1;
  return { width: SETBOOK.cellW * cams, height: SETBOOK.cellH * times.length };
};

export const SetBook: React.FC<SetBookProps> = ({ location, times = ["golden", "blue"], people = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const l = LOCATIONS.find((x) => x.location.id === location)?.location;
  if (!l) return <AbsoluteFill style={{ background: "#300", color: "#fff", fontSize: 40 }}>No location {location}</AbsoluteFill>;
  const Set = sets[l.id];
  return (
    <AbsoluteFill style={{ backgroundColor: "#111", flexDirection: "row", flexWrap: "wrap" }}>
      {times.flatMap((time) =>
        Object.entries(l.cameras).map(([name, cam]) => {
          const p = palettes[time];
          return (
            <div key={`${time}-${name}`} style={{ width: SETBOOK.cellW, height: SETBOOK.cellH, position: "relative" }}>
              <Stage width={SETBOOK.cellW} height={SETBOOK.cellH}>
                <CameraRig pos={cam.pos} look={cam.look} fov={cam.fov} />
                <Environment palette={p} />
                <Set palette={p} frame={frame} fps={fps} camera={cam.pos} />
                {people.map(({ id, mark }) => {
                  const m = l.marks[mark];
                  if (!m) return null;
                  return <Character key={id} look={cast[id]} pose={restPose({ position: [m.at[0], l.ground(m.at[0], m.at[1]), m.at[1]], heading: m.heading ?? 0 })} />;
                })}
                {p.light.rain > 0 && <Rain frame={frame} fps={fps} around={cam.pos} amount={p.light.rain} />}
                <PostFX focusTarget={cam.look} focusRange={10} bokehScale={1.2} saturation={p.grade.saturation} contrast={p.grade.contrast} bloom={p.grade.bloom} vignette={p.grade.vignette} />
              </Stage>
              <div style={{ position: "absolute", top: 14, width: "100%", textAlign: "center", fontFamily: SERIF, fontSize: 30, color: "#fff6e8", textShadow: "0 2px 10px #000" }}>
                {name} · {time}
              </div>
            </div>
          );
        }),
      )}
    </AbsoluteFill>
  );
};
