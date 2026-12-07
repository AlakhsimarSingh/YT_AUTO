import { AbsoluteFill, interpolate } from "remotion";
import type { VoiceId } from "../audio/voices";
import type { Subtitle } from "../director/compile";
import { SANS } from "../lib/fonts";

export const SPEAKER_COLOR: Record<VoiceId, string> = {
  mira: "#ffc65c",
  tobin: "#f0d48a",
  june: "#ff9fbd",
  rowan: "#9fe0ae",
  pip: "#ff8c6e",
  mayor: "#e7a0cc",
  gran: "#c8b6f0", // soft lavender: a voice from somewhere else
  hollins: "#a8c4e8", // cool city blue
  abel: "#cfe3c4", // Rowan's green, faded
  mum: "#f5c8a8", // warm peach: family, from far away
};

// Word-by-word captions, the way people watch Shorts with the sound off:
// the whole line is up, and each word lights up in the speaker's colour as
// it's said. Sits above the area the platforms cover with their own UI.
export const Captions: React.FC<{ subs: Subtitle[]; frame: number }> = ({ subs, frame }) => {
  const s = subs.find((x) => frame >= x.from && frame < x.to);
  if (!s) return null;
  const fade = Math.min(interpolate(frame, [s.from, s.from + 3], [0, 1]), interpolate(frame, [s.to - 3, s.to], [1, 0]));
  const pop = interpolate(frame, [s.from, s.from + 5], [0.92, 1], { extrapolateRight: "clamp" });
  const color = SPEAKER_COLOR[s.actor];
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 500, opacity: fade }}>
      <div style={{ maxWidth: 940, textAlign: "center", transform: `scale(${pop})` }}>
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: 32,
            letterSpacing: 3,
            color,
            textTransform: "uppercase",
            textShadow: "0 2px 10px rgba(0,0,0,0.7)",
            marginBottom: 8,
          }}
        >
          {s.speaker}
        </div>
        <div style={{ lineHeight: 1.18 }}>
          {s.words.map((w, i) => {
            const said = frame >= w.from;
            const now = frame >= w.from && frame < Math.max(w.to, w.from + 4);
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  margin: "0 9px",
                  fontFamily: SANS,
                  fontWeight: 800,
                  fontSize: 68,
                  color: now ? color : said ? "#fffaf0" : "rgba(255,250,240,0.6)",
                  transform: `scale(${now ? 1.1 : 1})`,
                  WebkitTextStroke: "2px rgba(25,12,6,0.85)",
                  textShadow: "0 4px 14px rgba(0,0,0,0.65)",
                }}
              >
                {w.text}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
