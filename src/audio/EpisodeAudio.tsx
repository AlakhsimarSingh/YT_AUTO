import { useMemo } from "react";
import { Html5Audio, interpolate, Sequence, staticFile } from "remotion";
import type { Compiled } from "../director/compile";
import type { EpisodeCompiled } from "../director/episode";
import { ambienceFor, flutterFile, MIX, scoreFile, sfxFile, stepFile } from "./sounds";

// Footstep events from the compiled walk cycle: one per foot strike, louder
// for a brisk stride and quieter the further the walker is from the camera.
// Only the cast, and only near the camera: background villagers walking all
// episode long read as a constant tapping, not as life.
export const footsteps = (c: Compiled) => {
  const events: { frame: number; volume: number; variant: number }[] = [];
  let n = 0;
  for (const a of c.actors) {
    for (let f = 1; f < c.frames; f++) {
      const strike = Math.floor(a.phase[f] / Math.PI) !== Math.floor(a.phase[f - 1] / Math.PI);
      if (!strike || a.walk[f] < 0.15) continue;
      const cam = c.camera(f).pos;
      const d = Math.hypot(cam[0] - a.x[f], cam[2] - a.z[f]);
      if (d > 6) continue;
      const weight = 0.7 + a.look.build.width * 0.3; // the Mayor lands heavier than Pip
      events.push({ frame: f, volume: Math.min(1, (a.walk[f] * weight * 2.2) / (1 + d * 0.45)), variant: n++ });
    }
  }
  return events;
};

// Wings: one flutter per pigeon take-off, quieter further from the camera.
const flutters = (c: Compiled) =>
  c.pigeons.flatMap((p) =>
    p.takeoffs.map((frame) => {
      const cam = c.camera(frame).pos;
      const b = p.frames[frame].pos;
      return { frame, volume: Math.min(1, 2.5 / (1 + Math.hypot(cam[0] - b[0], cam[2] - b[2]))) };
    }),
  );

// Is anyone speaking at frame f (0..1, eased), for ducking the score.
const speechCurve = (e: EpisodeCompiled) => {
  const on = new Float32Array(e.frames);
  for (const s of e.subtitles) for (let f = s.from; f < Math.min(e.frames, s.to); f++) on[f] = 1;
  const out = new Float32Array(e.frames);
  let v = 0;
  for (let f = 0; f < e.frames; f++) {
    v += (on[f] - v) * (on[f] > v ? 0.25 : 0.06); // duck fast, recover slowly
    out[f] = v;
  }
  return out;
};

export const EpisodeAudio: React.FC<{ e: EpisodeCompiled }> = ({ e }) => {
  const speech = useMemo(() => speechCurve(e), [e]);
  const perScene = useMemo(() => e.scenes.map(({ c, offset }) => ({ c, offset, steps: footsteps(c), wings: flutters(c) })), [e]);
  const fadeOut = (f: number) => interpolate(f, [e.frames - 30, e.frames - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <>
      {/* Each scene's own ambience (garden birds, a quiet kitchen...), with short fades at the cuts. */}
      {perScene.map(({ c, offset }, i) => (
        <Sequence key={`a${i}`} from={offset} durationInFrames={c.frames} layout="none">
          <Html5Audio
            src={staticFile(ambienceFor(c.episode.time ?? "golden", c.episode.ambience, c.episode.location.ambience))}
            loop
            volume={(f) => MIX.ambience * interpolate(f, [0, 10, c.frames - 10, c.frames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) * fadeOut(f + offset)}
          />
        </Sequence>
      ))}
      <Html5Audio
        src={staticFile(scoreFile(e.episode.id))}
        volume={(f) => {
          const s = speech[Math.min(e.frames - 1, f)] ?? 0;
          return (MIX.music + (MIX.musicUnderDialogue - MIX.music) * s) * fadeOut(f);
        }}
      />
      {e.sfx.map((s, i) => (
        <Sequence key={`x${i}`} from={s.from} layout="none">
          <Html5Audio src={staticFile(sfxFile(s.sound))} volume={MIX.sfx} />
        </Sequence>
      ))}
      {e.voiceClips.map((v, i) => (
        <Sequence key={`v${i}`} from={v.from} layout="none">
          <Html5Audio src={staticFile(v.file)} volume={MIX.voice} />
        </Sequence>
      ))}
      {perScene.flatMap(({ c, offset, steps }, si) =>
        steps.map((s, i) => (
          <Sequence key={`s${si}-${i}`} from={offset + s.frame} durationInFrames={12} layout="none">
            <Html5Audio src={staticFile(stepFile(c.episode.location.floor ?? "cobbles", s.variant))} volume={MIX.steps * s.volume} />
          </Sequence>
        )),
      )}
      {perScene.flatMap(({ offset, wings }, si) =>
        wings.map((s, i) => (
          <Sequence key={`p${si}-${i}`} from={offset + s.frame} durationInFrames={30} layout="none">
            <Html5Audio src={staticFile(flutterFile(i))} volume={MIX.flutter * s.volume} />
          </Sequence>
        )),
      )}
    </>
  );
};
