import { SERIF, SANS, HAND } from "../lib/fonts";
// Story text that lives in the world: a message on a phone screen, a note
// being written, a letter on a desk. The camera reads it in an insert, the
// way a film would, instead of a graphic popping up over the picture.
//
// Pure canvas drawing, shared by the sets (a phone on the desk, a sticky
// pad) and the characters (the phone in someone's hand).

export type Writing =
  | { message: { from: string; body: string; time?: string } } // a text arriving
  | { voicemail: { from: string; items: string[]; playing?: number } } // the list; `playing`: that one is playing
  | { note: string; tally?: Tally } // handwriting, appearing word by word; `tally`: days ticked off under it
  | { letter: { head: string; body: string } };

// A row of hand-drawn boxes under a note, one per day, the gone ones crossed out.
export type Tally = { of: number; crossed: number };

// What a surface shows on one frame. progress: 0..1 through its time on show
// (how much of a note is written, how far a voicemail has played).
export type Shown = Writing & { progress: number };

// The words a viewer has to read, for the QA's "on camera long enough" check.
export const wordsIn = (w: Writing) =>
  ("message" in w ? `${w.message.from} ${w.message.body}` : "voicemail" in w ? `Voicemail ${w.voicemail.from}` : "note" in w ? w.note : w.letter.body).split(/\s+/).length;

// How much of a note is written so far (it's written over its whole time).
export const notePart = (text: string, progress: number) => {
  const words = text.split(" ");
  return words.slice(0, Math.floor(Math.min(1, progress) * words.length + 0.001)).join(" ");
};

const UI = SANS;

const wrap = (g: CanvasRenderingContext2D, text: string, width: number) => {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
};

const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

// A phone screen, portrait (w x 2w). Nothing to show: the screen is off.
// Sized for an insert: the type is big, like a phone held up to the lens.
export const drawPhoneScreen = (g: CanvasRenderingContext2D, w: number, h: number, shown: Shown | null) => {
  const u = w / 100; // layout unit
  if (!shown) {
    g.fillStyle = "#07080c";
    g.fillRect(0, 0, w, h);
    return;
  }
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#1b2340");
  bg.addColorStop(1, "#0b0e1a");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.textAlign = "center";
  g.fillStyle = "rgba(255,255,255,0.9)";

  if (shown && "voicemail" in shown) {
    const v = shown.voicemail;
    g.textAlign = "left";
    g.font = `bold ${10 * u}px ${UI}`;
    g.fillText("Voicemail", 7 * u, 24 * u);
    v.items.forEach((when, i) => {
      const y = 36 * u + i * 30 * u;
      const on = v.playing === i;
      if (on) {
        g.fillStyle = "rgba(61,139,253,0.18)";
        g.fillRect(0, y - 4 * u, w, 30 * u);
      }
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.fillRect(7 * u, y - 4 * u, w - 14 * u, 0.5 * u);
      g.fillStyle = "#3d8bfd";
      g.beginPath();
      g.arc(10 * u, y + 7 * u, 2 * u, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#f2f4f8";
      g.font = `bold ${8.5 * u}px ${UI}`;
      g.fillText(v.from, 16 * u, y + 10 * u);
      g.fillStyle = "#9aa0ad";
      g.font = `${6 * u}px ${UI}`;
      g.fillText(when, 16 * u, y + 19 * u);
      if (on) {
        // Playing: a progress bar along the bottom of the row.
        g.fillStyle = "rgba(255,255,255,0.18)";
        g.fillRect(16 * u, y + 23 * u, w - 30 * u, 1.2 * u);
        g.fillStyle = "#3d8bfd";
        g.fillRect(16 * u, y + 23 * u, (w - 30 * u) * shown.progress, 1.2 * u);
      }
      g.fillStyle = "#3d8bfd";
      g.font = `${9 * u}px ${UI}`;
      g.textAlign = "right";
      g.fillText(on ? "❚❚" : "▶", w - 7 * u, y + 13 * u);
      g.textAlign = "left";
    });
    return;
  }

  // Lock screen: the time, big.
  const time = "message" in shown ? (shown.message.time ?? "2:14") : "2:14";
  g.font = `300 ${30 * u}px ${UI}`;
  g.fillText(time, w / 2, 46 * u);
  g.font = `${6 * u}px ${UI}`;
  g.fillStyle = "rgba(255,255,255,0.7)";
  g.fillText("Tuesday", w / 2, 56 * u);
  if (!("message" in shown)) return;

  // The notification card.
  const m = shown.message;
  g.font = `${9 * u}px ${UI}`;
  const lines = wrap(g, m.body, 78 * u);
  const top = 72 * u;
  const cardH = 22 * u + lines.length * 11.5 * u;
  roundRect(g, 5 * u, top, w - 10 * u, cardH, 6 * u);
  g.fillStyle = "rgba(244,244,248,0.94)";
  g.fill();
  g.textAlign = "left";
  g.fillStyle = "#5fbf6a";
  roundRect(g, 10 * u, top + 5 * u, 8 * u, 8 * u, 2 * u);
  g.fill();
  g.fillStyle = "#1c1c1e";
  // The sender shrinks to fit the card rather than run off it.
  let fromSize = 7 * u;
  g.font = `bold ${fromSize}px ${UI}`;
  while (fromSize > 4 * u && g.measureText(m.from).width > w - 31 * u) g.font = `bold ${(fromSize -= 0.25 * u)}px ${UI}`;
  g.fillText(m.from, 21 * u, top + 11.5 * u);
  g.font = `${9 * u}px ${UI}`;
  lines.forEach((l, i) => g.fillText(l, 10 * u, top + 24 * u + i * 11.5 * u));
};

// A sticky note (square), in her handwriting, written up to `progress`. With
// a tally, the words sit in the top half and the day boxes below.
export const drawNote = (g: CanvasRenderingContext2D, size: number, text: string, progress: number, tally?: Tally) => {
  g.fillStyle = "#f7e27a";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "rgba(0,0,0,0.06)";
  g.fillRect(0, 0, size, size * 0.12);
  if (tally) drawTally(g, size, tally);
  const all = text.split(" ");
  const part = notePart(text, progress);
  if (!part) return;
  g.fillStyle = "#1f2d58";
  g.textAlign = "center";
  const fontSize = Math.round(size * (tally ? 0.11 : 0.15));
  const middle = tally ? size * 0.36 : size / 2;
  g.font = `${fontSize}px ${HAND}`;
  // Lay out the whole note, so words don't jump as more are written.
  const lines = wrap(g, all.join(" "), size * 0.86);
  const lh = fontSize * 1.22;
  let left = part.split(" ").length;
  lines.forEach((l, i) => {
    const words = l.split(" ");
    const show = words.slice(0, Math.max(0, left)).join(" ");
    left -= words.length;
    if (!show) return;
    const y = middle - ((lines.length - 1) * lh) / 2 + i * lh + fontSize * 0.35;
    // Left-aligned within the centred line, so a half-written line doesn't shift.
    const x0 = size / 2 - g.measureText(l).width / 2;
    g.textAlign = "left";
    g.fillText(show, x0, y);
  });
};

// Ten boxes a row, in pen, slightly uneven; crossed ones get an X.
const drawTally = (g: CanvasRenderingContext2D, size: number, t: Tally) => {
  const cols = 10;
  const cell = (size * 0.8) / cols;
  const x0 = size * 0.1;
  const y0 = size * 0.62;
  g.strokeStyle = "#1f2d58";
  g.lineWidth = Math.max(1, size * 0.006);
  for (let i = 0; i < t.of; i++) {
    const x = x0 + (i % cols) * cell + Math.sin(i * 2.3) * cell * 0.04;
    const y = y0 + Math.floor(i / cols) * cell * 1.05 + Math.cos(i * 1.7) * cell * 0.04;
    const b = cell * 0.72;
    g.strokeRect(x, y, b, b);
    if (i < t.crossed) {
      g.beginPath();
      g.moveTo(x - b * 0.1, y - b * 0.1);
      g.lineTo(x + b * 1.1, y + b * 1.1);
      g.moveTo(x + b * 1.1, y - b * 0.1);
      g.lineTo(x - b * 0.1, y + b * 1.1);
      g.stroke();
    }
  }
};

// A typed letter on cream paper (w x 1.3w): the firm, then the line that matters.
export const drawLetter = (g: CanvasRenderingContext2D, w: number, head: string, body: string) => {
  const h = Math.round(w * 1.3);
  const u = w / 100;
  g.fillStyle = "#f6f0e2";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#6a5e4c";
  g.textAlign = "center";
  g.font = `${5.5 * u}px ${SERIF}`;
  g.fillText(head.toUpperCase(), w / 2, 12 * u);
  g.fillStyle = "#c9bea6";
  g.fillRect(8 * u, 16 * u, w - 16 * u, 0.5 * u);
  // Lines of small print above and below, too small to read.
  g.fillStyle = "#d4cab4";
  for (const y of [24, 29, 34, 96, 101, 106, 111]) g.fillRect(8 * u, y * u, (y % 2 ? 70 : 84) * u, 1.6 * u);
  g.fillStyle = "#2a2620";
  g.textAlign = "left";
  g.font = `${8.5 * u}px ${SERIF}`;
  wrap(g, body, w - 16 * u).forEach((l, i) => g.fillText(l, 8 * u, 48 * u + i * 11 * u));
};
