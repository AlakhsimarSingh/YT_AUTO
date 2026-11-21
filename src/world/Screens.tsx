import { useLiveTexture } from "./locations/textures";
import { drawLetter, drawNote, drawPhoneScreen, notePart, type Shown, type Tally } from "./writing";

// Redraw keys: only what's visible changes the texture.
const screenKey = (s: Shown | null) => (s ? JSON.stringify({ ...s, progress: "voicemail" in s ? Math.round(s.progress * 60) : 0 }) : "off");

// A phone's screen, facing +z, width w (the canvas is 2:1 portrait). Lit
// from inside: the picture shows as drawn, a touch under full white so the
// bloom doesn't burn the words out.
export const PhoneScreen: React.FC<{ shown: Shown | null; w: number; glow?: number }> = ({ shown, w, glow = 1 }) => {
  const tex = useLiveTexture(360, 720, (g) => drawPhoneScreen(g, 360, 720, shown), screenKey(shown));
  const k = Math.min(1, 0.78 * glow);
  return (
    <mesh>
      <planeGeometry args={[w, w * 2]} />
      <meshBasicMaterial map={tex} color={[k, k, k]} />
    </mesh>
  );
};

// The top sheet of a sticky pad, facing +z: blank, or a note being written.
export const NoteSheet: React.FC<{ text: string | null; progress: number; size: number; tally?: Tally }> = ({ text, progress, size, tally }) => {
  const tex = useLiveTexture(320, 320, (g) => drawNote(g, 320, text ?? "", text ? progress : 0, tally), (text ? notePart(text, progress) : "blank") + JSON.stringify(tally ?? null));
  return (
    <mesh>
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial map={tex} roughness={0.9} />
    </mesh>
  );
};

// A letter, facing +z.
export const LetterSheet: React.FC<{ head: string; body: string; w: number }> = ({ head, body, w }) => {
  const tex = useLiveTexture(400, 520, (g) => drawLetter(g, 400, head, body), head + body);
  return (
    <mesh>
      <planeGeometry args={[w, w * 1.3]} />
      <meshStandardMaterial map={tex} color="#e4ddd0" roughness={0.92} />
    </mesh>
  );
};
