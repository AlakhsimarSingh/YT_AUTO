// Minimal 16-bit PCM WAV writer/reader for generated audio.
import { readFileSync, writeFileSync } from "node:fs";

export const writeWav = (path: string, channels: Float32Array[], sampleRate: number) => {
  const n = channels[0].length;
  const ch = channels.length;
  const buf = Buffer.alloc(44 + n * ch * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * ch * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(ch, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * ch * 2, 28);
  buf.writeUInt16LE(ch * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * ch * 2, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, channels[c][i]));
      buf.writeInt16LE(Math.round(v * 32767), o);
      o += 2;
    }
  }
  writeFileSync(path, buf);
};

export const readWavMono = (path: string): { samples: Float32Array; sampleRate: number } => {
  const b = readFileSync(path);
  const ch = b.readUInt16LE(22);
  const sampleRate = b.readUInt32LE(24);
  let p = 12;
  while (b.toString("ascii", p, p + 4) !== "data") p += 8 + b.readUInt32LE(p + 4);
  const len = b.readUInt32LE(p + 4) / 2 / ch;
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) samples[i] = b.readInt16LE(p + 8 + i * ch * 2) / 32768;
  return { samples, sampleRate };
};
