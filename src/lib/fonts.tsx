import { useEffect, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";

// The fonts ship with the project (public/fonts, all under the SIL Open Font
// License), so every machine draws exactly the same letters: system fonts
// like Georgia or Segoe differ between Windows, Mac and Linux, or are missing.
export const SERIF = "'Willow Serif', serif"; // Gelasio: Georgia's shapes and metrics
export const SANS = "'Willow Sans', sans-serif"; // Open Sans: phone screens, signs, captions
export const HAND = "'Willow Hand', cursive"; // Kalam: Gran's and Mira's handwriting

const FACES: [family: string, file: string, descriptors: FontFaceDescriptors][] = [
  ["Willow Serif", "gelasio.ttf", { style: "normal", weight: "400 700" }],
  ["Willow Serif", "gelasio-italic.ttf", { style: "italic", weight: "400 700" }],
  ["Willow Sans", "opensans.ttf", { style: "normal", weight: "300 800" }],
  ["Willow Hand", "kalam.ttf", { style: "normal", weight: "400" }],
];

let loading: Promise<void> | null = null;
export const loadFonts = () =>
  (loading ??= Promise.all(
    FACES.map(async ([family, file, descriptors]) => {
      const face = new FontFace(family, `url(${staticFile(`fonts/${file}`)})`, descriptors);
      await face.load();
      (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
    }),
  ).then(() => undefined));

// Draws nothing until the fonts are in, and holds the frame until then: text
// painted into canvas textures is drawn once, so it must never be drawn with
// a fallback font.
// One wrapper per component (cached), so re-rendering the root never remounts a scene.
const wrapped = new WeakMap<object, React.FC<never>>();
export const withFonts = <P extends object>(Component: React.ComponentType<P>): React.FC<P> => {
  const known = wrapped.get(Component);
  if (known) return known as unknown as React.FC<P>;
  const WithFonts: React.FC<P> = (props) => {
    const [handle] = useState(() => delayRender("Loading fonts"));
    const [ready, setReady] = useState(false);
    useEffect(() => {
      loadFonts()
        .then(() => {
          setReady(true);
          continueRender(handle);
        })
        .catch((e) => cancelRender(e));
    }, [handle]);
    return ready ? <Component {...props} /> : null;
  };
  wrapped.set(Component, WithFonts as unknown as React.FC<never>);
  return WithFonts;
};
