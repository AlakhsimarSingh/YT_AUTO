import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { HAND } from "../../lib/fonts";

// A texture drawn in code on a 2D canvas: signs, posters, handwriting.
export const useCanvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, deps: unknown[]) =>
  useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d")!);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

// The same, redrawn whenever `key` changes (a phone screen, a note being
// written). The old texture is freed.
export const useLiveTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, key: string) => {
  const tex = useCanvasTexture(w, h, draw, [key]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
};

// Gran's handwriting on a yellow sticky note, wrapped to fit.
export const drawStickyNote = (g: CanvasRenderingContext2D, text: string, size = 256) => {
  g.fillStyle = "#f7e27a";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "rgba(0,0,0,0.06)";
  g.fillRect(0, 0, size, size * 0.12); // the sticky strip
  g.fillStyle = "#2b3a6b";
  g.textAlign = "center";
  const fontSize = Math.round(size * 0.13);
  g.font = `${fontSize}px ${HAND}`;
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > size * 0.84 && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  lines.push(line);
  const lh = fontSize * 1.25;
  lines.forEach((l, i) => g.fillText(l, size / 2, size / 2 - ((lines.length - 1) * lh) / 2 + i * lh + fontSize * 0.35));
};
