// The director: compiles an episode script into frame-exact actor poses,
// camera framing and subtitles. Pure and deterministic, so the QA tests can
// sample every frame of every episode before anything is rendered.

import { cast, type CastId } from "../characters/cast";
import { autoBlink, blendFace, emotions, restPose, type Emotion } from "../characters/expressions";
import type { CharacterLook, CharacterPose, FaceState, GestureName } from "../characters/types";
import { moveAt, STRIDE_PER_UNIT, type MoveSpec } from "../engine/locomotion";
import { createPath } from "../engine/path";
import { angleDelta, type Vec2 } from "../lib/geom";
import { clamp, lerp, smoothstep, wobble } from "../lib/math";
import { footprint } from "../characters/body";
import { cameraFor, type CameraFrame } from "./camera";
import { route } from "./route";
import { compileExtras, type ExtraTrack } from "./extras";
import { simulateFlock, type PigeonTrack } from "./pigeons";
import type { Obstacle } from "../world/layout";
import { resolveTiming, type TimedCue } from "./timing";
import { ENVELOPE_FPS, offscreenNames, type VoiceClip, type VoiceId, type VoiceManifest } from "../audio/voices";
import generatedVoices from "../generated/voices.json";
import { displayText } from "../audio/lines";
import { talkAt } from "./talk";
import { visemeAt } from "./visemes";
import type { Action, Episode, Mood, Place, Sfx, Target } from "./types";
import type { Shown } from "../world/writing";
import { HAMMER_PERIOD } from "../characters/gestures";

const TURN_RATE = 4; // rad/s average; smoothstep peaks at 1.5x, under the QA limit of 7
const BLEND = 8; // frames for face / gesture blends
const LOOK_BLEND = 10;

export type ActorTrack = {
  id: CastId;
  look: CharacterLook;
  x: Float64Array;
  z: Float64Array;
  heading: Float64Array;
  phase: Float64Array;
  walk: Float64Array;
  pose: (frame: number) => CharacterPose;
};

// words: each displayed word and the frames it is spoken over (captions).
export type CaptionWord = { text: string; from: number; to: number };
export type Subtitle = { from: number; to: number; actor: VoiceId; speaker: string; text: string; words: CaptionWord[] };
export type VoiceCue = { file: string; from: number; actor: VoiceId };

export type Compiled = {
  episode: Episode;
  fps: number;
  frames: number;
  actors: ActorTrack[];
  camera: (frame: number) => CameraFrame;
  subtitles: Subtitle[];
  voiceClips: VoiceCue[];
  cues: TimedCue[];
  music: { from: number; mood: Mood }[];
  motifs: { from: number; actor: CastId }[];
  writing: (surface: string, frame: number) => Shown | null; // story text on a prop or an actor's phone
  writingSpans: { on: string; from: number; to: number; shown: (frame: number) => Shown }[];
  hidden: (prop: string, frame: number) => boolean; // set props that have gone (picked up, opened)
  sfx: { from: number; sound: Sfx }[];
  // Pace, in frames (see Episode): the turn, fast-cut stretches, meant silences, the hard cut.
  turn?: number;
  tension: { from: number; to: number }[];
  holds: { from: number; to: number }[];
  blackFrom?: number;
  extras: ExtraTrack[];
  pigeons: PigeonTrack[];
  obstacles: Obstacle[]; // the location's, plus villagers standing still
  seconds: number;
  ground: (x: number, z: number) => number;
};

export class ScriptError extends Error {}

// Times each displayed word from the speech-recognition word timings (by
// position when the counts differ), or spreads them evenly without a clip.
const captionWords = (text: string, clip: VoiceClip | undefined, f0: number, f1: number, fps: number): CaptionWord[] => {
  const shown = text.split(/\s+/).filter(Boolean);
  const heard = clip?.words ?? [];
  if (!heard.length) {
    const per = (f1 - f0) / shown.length;
    return shown.map((w, i) => ({ text: w, from: Math.round(f0 + i * per), to: Math.round(f0 + (i + 1) * per) }));
  }
  return shown.map((w, i) => {
    const j = shown.length === heard.length ? i : Math.round((i * (heard.length - 1)) / Math.max(1, shown.length - 1));
    const h = heard[Math.min(heard.length - 1, j)];
    return { text: w, from: f0 + Math.round(h.s * fps), to: f0 + Math.round(h.e * fps) };
  });
};

export const compile = (ep: Episode, voices: VoiceManifest = generatedVoices as VoiceManifest, tail?: number): Compiled => {
  const fps = ep.fps ?? 30;
  const timing = resolveTiming(ep, voices, tail);
  const seconds = timing.seconds;
  const frames = Math.round(seconds * fps);
  const F = (s: number) => Math.round(s * fps);
  const ground = ep.location.ground;
  // Background villagers. Ones who stay put (chatting, sitting) are obstacles
  // for this episode, so the cast walks around them and cameras avoid them.
  const extraList = ep.extras === "none" ? [] : ep.extras === undefined || ep.extras === "location" ? (ep.location.life ?? []) : ep.extras;
  const extras = compileExtras(extraList, frames, fps, ep.location.ground, ep.location.obstacles);
  const obstacles: Obstacle[] = [
    ...ep.location.obstacles,
    ...extras
      .filter((e) => e.routine.kind === "chat" || e.routine.kind === "idle") // sitters are on the bench, already an obstacle
      .map((e) => ({ name: `villager ${e.id}`, kind: "circle" as const, c: [e.x[0], e.z[0]] as Vec2, r: footprint(e.look) - 0.06, height: 1.1 })),
  ];
  const location = { ...ep.location, obstacles };
  const marks = ep.location.marks as Record<string, { at: Vec2; heading?: number }>;
  const ids = Object.keys(ep.cast) as CastId[];

  const place = (p: Place<string>): Vec2 => {
    if (typeof p !== "string") return p;
    const m = marks[p];
    if (!m) throw new ScriptError(`Unknown mark "${p}" in ${ep.location.name}. Known: ${Object.keys(marks).join(", ")}`);
    return m.at;
  };

  // --- pass 1: positions and headings, all actors in lockstep ------------
  type Sim = {
    x: number;
    z: number;
    heading: number;
    dist: number;
    walk: null | {
      path: ReturnType<typeof createPath>;
      spec: MoveSpec;
      startHeading: number;
      turnFrames: number;
      base: number;
      thenFace?: Target<string, CastId> | number;
    };
    turn: null | { from: number; delta: number; f0: number; n: number };
  };
  const tracks = new Map<CastId, Omit<ActorTrack, "pose">>();
  const sims = new Map<CastId, Sim>();
  for (const id of ids) {
    if (!cast[id]) throw new ScriptError(`Unknown actor "${id}"`);
    const [x, z] = place(ep.cast[id].start);
    sims.set(id, { x, z, heading: 0, dist: 0, walk: null, turn: null });
    tracks.set(id, {
      id,
      look: cast[id],
      x: new Float64Array(frames),
      z: new Float64Array(frames),
      heading: new Float64Array(frames),
      phase: new Float64Array(frames),
      walk: new Float64Array(frames),
    });
  }

  const pointOf = (t: Target<string, CastId>, f: number): Vec2 => {
    if (typeof t === "object" && !Array.isArray(t)) {
      const s = sims.get(t.actor);
      if (!s) throw new ScriptError(`"${t.actor}" is not in this episode's cast`);
      const tr = tracks.get(t.actor)!;
      return f > 0 ? [tr.x[f - 1], tr.z[f - 1]] : [s.x, s.z];
    }
    return place(t as Place<string>);
  };
  const angleTo = (s: { x: number; z: number }, t: Target<string, CastId> | number, f: number) => {
    if (typeof t === "number") return t;
    const [tx, tz] = pointOf(t, f);
    return Math.atan2(tx - s.x, tz - s.z);
  };
  const startTurn = (s: Sim, to: number, f: number) => {
    const delta = angleDelta(s.heading, to);
    s.turn = { from: s.heading, delta, f0: f, n: Math.max(6, Math.ceil((Math.abs(delta) / TURN_RATE) * fps)) };
  };

  // Initial headings (may point at another actor's start).
  for (const id of ids) {
    const s = sims.get(id)!;
    const h = ep.cast[id].heading;
    const start = ep.cast[id].start;
    s.heading = h === undefined ? (typeof start === "string" ? (marks[start].heading ?? 0) : 0) : angleTo(s, h, 0);
  }

  const cues = timing.cues;
  for (const c of cues) {
    if (!ids.includes(c.actor)) throw new ScriptError(`Cue at ${c.at.toFixed(2)}s uses "${c.actor}", who is not in the cast`);
    if (c.at < 0 || c.end > seconds) throw new ScriptError(`Cue at ${c.at.toFixed(2)}s runs outside the episode (0-${seconds.toFixed(2)}s)`);
  }

  for (let f = 0; f < frames; f++) {
    for (const id of ids) {
      const s = sims.get(id)!;
      for (const c of cues) {
        if (c.actor !== id || F(c.at) !== f) continue;
        const a = c as unknown as Action<string, CastId>;
        if (a.do === "walk") {
          if (s.walk) throw new ScriptError(`${id} at ${c.at}s: new walk while still walking`);
          // Each leg is routed around obstacles; `via` points are kept as given.
          const legs: Vec2[] = [[s.x, s.z], ...(a.via ?? []).map(place), place(a.to)];
          const pts: Vec2[] = [legs[0]];
          for (let i = 1; i < legs.length; i++) pts.push(...route(legs[i - 1], legs[i], obstacles, footprint(cast[id])).slice(1));
          const path = createPath(pts);
          const speed = a.speed ?? 1.1;
          const startHeading = s.heading;
          const delta = angleDelta(startHeading, path.at(Math.min(0.05, path.length)).heading);
          const turnFrames = Math.max(6, Math.ceil((Math.abs(delta) / TURN_RATE) * fps));
          const lead = Math.round(turnFrames * 0.6); // turn first, then step off
          // Faster gaits need longer to get going and to stop (a run can't start
          // from standing in half a second): peak accel stays under the QA limit.
          const accel = Math.max(16, Math.ceil((speed / 2.4) * fps));
          const decel = Math.max(20, Math.ceil((speed / 2.4) * fps));
          const total = Math.round((path.length / speed) * fps + (accel + decel) / 2);
          s.walk = {
            path,
            spec: { startFrame: f + lead, endFrame: f + lead + total, distance: path.length, accelFrames: accel, decelFrames: decel },
            startHeading,
            turnFrames,
            base: s.dist,
            thenFace: a.thenFace,
          };
          s.turn = null;
        } else if ((a.do === "sit" || a.do === "stand") && s.walk) {
          throw new ScriptError(`${id} at ${c.at.toFixed(2)}s: can't ${a.do} while walking`);
        } else if (a.do === "face") {
          if (s.walk) throw new ScriptError(`${id} at ${c.at}s: "face" while walking (use walk.thenFace)`);
          startTurn(s, angleTo(s, a.target, f), f);
        }
      }

      if (s.walk) {
        const w = s.walk;
        const m = moveAt(w.spec, f);
        const at = w.path.at(m.distance);
        s.x = at.x;
        s.z = at.z;
        s.dist = w.base + m.distance;
        const k = smoothstep(0, w.turnFrames, f - (w.spec.startFrame - Math.round(w.turnFrames * 0.6)));
        s.heading = w.startHeading + angleDelta(w.startHeading, at.heading) * k;
        tracks.get(id)!.walk[f] = m.speed01;
        if (f >= w.spec.endFrame) {
          s.walk = null;
          if (w.thenFace !== undefined) startTurn(s, angleTo(s, w.thenFace, f), f);
        }
      } else if (s.turn) {
        const t = s.turn;
        s.heading = t.from + t.delta * smoothstep(0, t.n, f - t.f0);
        if (f >= t.f0 + t.n) s.turn = null;
      }

      const tr = tracks.get(id)!;
      tr.x[f] = s.x;
      tr.z[f] = s.z;
      tr.heading[f] = s.heading;
      tr.phase[f] = s.dist * STRIDE_PER_UNIT;
    }
  }

  // --- story writing, on set props and phones in hand ---------------------
  const surfaces = ep.location.surfaces ?? [];
  const writingSpans = timing.writing.map(({ at, seconds: len, until: _until, on, ...content }) => {
    if (!ids.includes(on as CastId) && !surfaces.includes(on)) {
      throw new ScriptError(`Writing at ${at.toFixed(2)}s is on "${on}": not in the cast, and not one of ${ep.location.name}'s surfaces (${surfaces.join(", ") || "none"})`);
    }
    if (len !== undefined && len <= 0) throw new ScriptError(`Writing at ${at.toFixed(2)}s on "${on}" ends before it starts`);
    const from = F(at);
    const end = len === undefined ? frames : F(at + len);
    // A note, once written, stays on the page.
    const to = "note" in content ? frames : end;
    return { on, from, to, shown: (frame: number) => ({ ...content, progress: clamp((frame - from) / Math.max(1, end - from)) }) as Shown };
  });
  const writing = (surface: string, frame: number): Shown | null => {
    const w = [...writingSpans].reverse().find((s) => s.on === surface && frame >= s.from && frame < s.to);
    return w ? w.shown(frame) : null;
  };

  // --- pass 2: face, gestures, speech, gaze ------------------------------
  const subtitles: Subtitle[] = [];
  // Who is speaking when (for listeners turning to the speaker).
  const speaking = cues.filter((c) => c.do === "say").map((c) => ({ actor: c.actor, f0: F(c.at), f1: F(c.end) }));
  const voiceClips: VoiceCue[] = [];
  const actors: ActorTrack[] = ids.map((id, index) => {
    const tr = tracks.get(id)!;
    const mine = cues.filter((c) => c.actor === id);

    // Emotions, each blending from wherever the face was when it started.
    const emo: { f: number; e: Emotion }[] = [];
    for (const c of mine) {
      if (c.do === "emote") emo.push({ f: F(c.at), e: c.emotion });
      if (c.do === "say" && c.emotion) emo.push({ f: F(c.at), e: c.emotion });
    }
    emo.sort((a, b) => a.f - b.f);
    const startFace: FaceState[] = [];
    // Face at frame f considering only emotion events up to index `last`.
    const faceUpTo = (f: number, last: number): FaceState => {
      let i = -1;
      while (i + 1 <= last && emo[i + 1].f <= f) i++;
      if (i < 0) return emotions.neutral;
      return blendFace(startFace[i], emotions[emo[i].e], smoothstep(emo[i].f, emo[i].f + BLEND, f));
    };
    emo.forEach((e, i) => (startFace[i] = faceUpTo(e.f, i - 1)));
    const faceAt = (f: number) => faceUpTo(f, emo.length - 1);

    // Gestures: one at a time; overlapping ones would pop, so reject them.
    const gest: { f0: number; f1: number; name: GestureName }[] = [];
    for (const c of mine) {
      if (c.do !== "gesture") continue;
      const f0 = F(c.at);
      const f1 = F(c.end);
      const prev = gest[gest.length - 1];
      if (prev && f0 < prev.f1 + BLEND) throw new ScriptError(`${id} at ${c.at}s: gesture "${c.name}" starts before "${prev.name}" has finished`);
      gest.push({ f0, f1, name: c.name });
    }

    // Lines of dialogue.
    const lines: { f0: number; f1: number; line: string; clip?: VoiceClip }[] = [];
    for (const c of mine) {
      if (c.do !== "say") continue;
      const f0 = F(c.at);
      const f1 = F(c.end);
      const prev = lines[lines.length - 1];
      if (prev && f0 < prev.f1) throw new ScriptError(`${id} at ${c.at.toFixed(2)}s: starts a line while still saying "${prev.line}"`);
      lines.push({ f0, f1, line: displayText(c.line), clip: c.clip });
      subtitles.push({ from: f0, to: f1, actor: id, speaker: cast[id].name, text: displayText(c.line), words: captionWords(displayText(c.line), c.clip, f0, f1, fps) });
      if (c.clip) voiceClips.push({ file: c.clip.file, from: f0, actor: id });
    }
    // Voices heard through this actor's phone: subtitled, but not lip-synced.
    for (const c of mine) {
      if (c.do !== "hear") continue;
      const f0 = F(c.at);
      const f1 = F(c.end);
      subtitles.push({ from: f0, to: f1, actor: c.voice, speaker: offscreenNames[c.voice], text: displayText(c.line), words: captionWords(displayText(c.line), c.clip, f0, f1, fps) });
      if (c.clip) voiceClips.push({ file: c.clip.file, from: f0, actor: c.voice });
    }

    // Props in hand, the phone at the ear, and sitting, over time.
    const castSpec = ep.cast[id];
    const carryAt = (f: number): CharacterPose["carry"] => {
      let v: CharacterPose["carry"] = castSpec.carry;
      for (const c of mine) if (c.do === "carry" && F(c.at) <= f) v = c.item ? { item: c.item, hand: c.hand ?? "R" } : null;
      return v;
    };
    // Writing on this actor's phone needs a phone in their hand.
    for (const w of writingSpans) {
      if (w.on !== id) continue;
      for (const f of [w.from, Math.min(frames, w.to) - 1]) {
        if (carryAt(f)?.item !== "phone") throw new ScriptError(`Writing on ${id}'s phone at ${(f / fps).toFixed(2)}s, but they aren't holding one (carry "phone")`);
      }
    }
    const phoneAt = (f: number) => {
      let v = castSpec.phone ?? false;
      for (const c of mine) if (c.do === "phone" && F(c.at) <= f) v = c.on;
      return v;
    };
    // The hand coming up to hold it there, and going down after: blended.
    const PHONE_BLEND = Math.round(0.35 * fps);
    const phoneHold = (f: number) => {
      let w = castSpec.phone ? 1 : 0;
      for (const c of mine) {
        if (c.do !== "phone" || F(c.at) > f) continue;
        const k = smoothstep(F(c.at), F(c.at) + PHONE_BLEND, f);
        w = c.on ? Math.max(w, k) : Math.min(w, 1 - k);
      }
      return w;
    };
    const SIT_FRAMES = Math.round(0.8 * fps);
    const sits = mine.filter((c) => c.do === "sit" || c.do === "stand").map((c) => ({ f: F(c.at), down: c.do === "sit", seat: c.do === "sit" ? (c.seat ?? 0.45) : 0 }));
    const sitAt = (f: number) => {
      let amount = castSpec.seat !== undefined ? 1 : 0;
      let seat = castSpec.seat ?? 0.45;
      for (const s of sits) {
        if (s.f > f) break;
        const k = smoothstep(s.f, s.f + SIT_FRAMES, f);
        if (s.down) seat = s.seat;
        amount = s.down ? Math.max(amount, k) : Math.min(amount, 1 - k);
      }
      return { amount, seat };
    };

    // Gaze targets (head only).
    const looks: { f: number; target: Target<string, CastId> | null }[] = [{ f: -LOOK_BLEND, target: null }];
    for (const c of mine) if (c.do === "look") looks.push({ f: F(c.at), target: c.target });
    // With no scripted gaze, people look at whoever is talking nearby, and
    // keep looking at them while they answer. Smoothed so heads turn, not snap.
    // We remember *who* we're attending to, not the head angle: the angle is
    // recomputed every frame from where our body faces now, so turning to
    // face someone never leaves the head pointing the old way.
    const autoYaw = new Float64Array(frames);
    {
      let attend: CastId | null = null;
      let v = 0;
      for (let f = 0; f < frames; f++) {
        const other = speaking.find((s) => s.actor !== id && f >= s.f0 && f < s.f1);
        const me = speaking.some((s) => s.actor === id && f >= s.f0 && f < s.f1);
        if (other) attend = other.actor;
        else if (!me && tr.walk[f] > 0.3) attend = null;
        let target = 0;
        if (attend) {
          const o = tracks.get(attend)!;
          const d = Math.hypot(o.x[f] - tr.x[f], o.z[f] - tr.z[f]);
          if (d < 6) target = clamp(angleDelta(tr.heading[f], Math.atan2(o.x[f] - tr.x[f], o.z[f] - tr.z[f])), -1.0, 1.0);
        }
        v += (target - v) * 0.12;
        autoYaw[f] = v;
      }
    }
    const yawFor = (t: Target<string, CastId> | null, f: number) => {
      if (!t) return autoYaw[f];
      const p = typeof t === "object" && !Array.isArray(t) ? [tracks.get(t.actor)!.x[f], tracks.get(t.actor)!.z[f]] : place(t as Place<string>);
      return clamp(angleDelta(tr.heading[f], Math.atan2(p[0] - tr.x[f], p[1] - tr.z[f])), -1.1, 1.1);
    };

    const pose = (frame: number): CharacterPose => {
      const f = Math.max(0, Math.min(frames - 1, Math.round(frame)));
      const t = f / fps;
      const sitting = sitAt(f);
      // Hips come down to the seat (the floor: hips just above it).
      const sitDrop = sitting.amount * (sitting.seat - 0.3 * tr.look.build.height + 0.02);

      let gesture: CharacterPose["gesture"] = { name: "idle", weight: 0, time: 0 };
      for (const g of gest) {
        if (f >= g.f0 && f < g.f1 + BLEND) {
          gesture = { name: g.name, weight: smoothstep(g.f0, g.f0 + BLEND, f) * (1 - smoothstep(g.f1, g.f1 + BLEND, f)), time: (f - g.f0) / fps };
        }
      }

      let talk = 0;
      let mouthShape: CharacterPose["mouthShape"];
      let emphasis = 0; // brows and a small nod on stressed words
      for (const l of lines) {
        if (f < l.f0 || f >= l.f1) continue;
        const tl = (f - l.f0) / fps;
        if (l.clip) {
          // Mouth follows the recorded voice: shape from the words, opening from loudness.
          const env = l.clip.envelope;
          const u = tl * ENVELOPE_FPS;
          const i = Math.floor(u);
          const loud = clamp(lerp(env[i] ?? 0, env[i + 1] ?? 0, u - i));
          if (l.clip.words?.length) {
            const v = visemeAt(l.clip.words, tl, loud);
            talk = v.open;
            mouthShape = { width: v.width, round: v.round };
            for (const w of l.clip.words) emphasis += Math.exp(-(((tl - w.s - 0.05) / 0.11) ** 2)) * loud;
          } else talk = clamp(loud * 1.15);
        } else {
          talk = talkAt(l.line, tl, (l.f1 - l.f0) / fps);
        }
      }
      emphasis = clamp(emphasis);

      let li = 0;
      while (li + 1 < looks.length && looks[li + 1].f <= f) li++;
      const prevYaw = li > 0 ? yawFor(looks[li - 1].target, f) : 0;
      const yaw = lerp(prevYaw, yawFor(looks[li].target, f), smoothstep(looks[li].f, looks[li].f + LOOK_BLEND, f));
      // Reading a phone or writing: eyes down on the hands.
      const down = gesture.name === "readPhone" || gesture.name === "write" ? gesture.weight : 0;

      return restPose({
        position: [tr.x[f], ground(tr.x[f], tr.z[f]) + sitDrop, tr.z[f]],
        heading: tr.heading[f],
        walkPhase: tr.phase[f],
        walk: tr.walk[f],
        headYaw: yaw * (1 - down) + wobble(t * 0.5, index + 2) * 0.05,
        headPitch: talk * 0.03 + emphasis * 0.05 + wobble(t * 0.4, index + 9) * 0.02 - down * 0.45,
        headRoll: wobble(t * 0.3, index + 5) * 0.025 - phoneHold(f) * 0.12, // leaning into the phone
        blink: autoBlink(f, fps, index * 3 + 1),
        talk,
        mouthShape,
        // While speaking, the feeling shows more: stronger brows, lift on stressed words.
        face: (() => {
          const fc = faceAt(f);
          const speakingNow = talk > 0.02 || emphasis > 0.05;
          return { ...fc, browAngle: fc.browAngle * (speakingNow ? 1.35 : 1), browHeight: fc.browHeight + emphasis * 0.018 };
        })(),
        gesture,
        time: t + index * 0.9,
        sit: sitting.amount,
        lean: -0.12 * sitting.amount * (sitting.seat < 0.1 ? 1 : 0), // on the floor: leaning back against something
        carry: carryAt(f),
        phoneAtEar: phoneAt(f) || phoneHold(f) > 0.5,
        phoneHold: phoneHold(f),
        screen: writing(id, f),
      });
    };

    return { ...tr, pose };
  });

  subtitles.sort((a, b) => a.from - b.from);

  // --- camera -------------------------------------------------------------
  const shots = timing.shots.map((s, i, all) => ({
    shot: s,
    f0: F(s.at),
    f1: i + 1 < all.length ? F(all[i + 1].at) : frames,
  }));
  if (!shots.length || shots[0].f0 !== 0) throw new ScriptError("The first shot must start at 0s");
  const byId = new Map(actors.map((a) => [a.id, a]));
  for (const s of shots) {
    const sh = s.shot;
    const used: CastId[] =
      sh.type === "medium" || sh.type === "close"
        ? [sh.actor]
        : sh.type === "two"
          ? sh.actors
          : sh.type === "ots"
            ? [sh.over, sh.toward]
            : sh.type === "insert" && typeof sh.target === "object" && !Array.isArray(sh.target)
              ? [sh.target.actor]
              : [];
    for (const a of used) if (!byId.has(a)) throw new ScriptError(`Shot at ${s.shot.at}s frames "${a}", who is not in the cast`);
  }

  const camera = (frame: number): CameraFrame => {
    const f = Math.max(0, Math.min(frames - 1, Math.round(frame)));
    let i = 0;
    while (i + 1 < shots.length && shots[i + 1].f0 <= f) i++;
    const s = shots[i];
    return cameraFor(s.shot, { f, f0: s.f0, f1: s.f1, fps, aspect: 9 / 16, actors: byId, location, place, ground });
  };

  voiceClips.sort((a, b) => a.from - b.from);
  const music = timing.music.flatMap((m) => ("mood" in m ? [{ from: F(m.at), mood: m.mood }] : []));
  const sfx: { from: number; sound: Sfx }[] = timing.sfx.map((s) => ({ from: F(s.at), sound: s.sound }));
  for (const c of cues) {
    if (c.do !== "gesture" || c.name !== "hammer") continue;
    for (let k = HAMMER_PERIOD / 2; k < c.end - c.at; k += HAMMER_PERIOD) if (k > 0.25) sfx.push({ from: F(c.at + k), sound: "thunk" });
  }
  sfx.sort((a, b) => a.from - b.from);
  const hidden = (prop: string, frame: number) => timing.hide.some((h) => h.prop === prop && F(h.at) <= frame);
  const motifs = timing.music.flatMap((m) => ("motif" in m ? [{ from: F(m.at), actor: m.motif }] : []));
  const pigeons = ep.location.flock ? simulateFlock(ep.location.flock, [...actors, ...extras], frames, fps, ground) : [];
  const frameSpan = (s: { from: number; to: number }) => ({ from: F(s.from), to: F(s.to) });
  return {
    episode: ep,
    fps,
    frames,
    seconds,
    actors,
    extras,
    pigeons,
    obstacles,
    camera,
    subtitles,
    voiceClips,
    cues,
    music,
    motifs,
    writing,
    writingSpans,
    hidden,
    sfx,
    ground,
    turn: timing.turn === undefined ? undefined : F(timing.turn),
    tension: timing.tension.map(frameSpan),
    holds: timing.holds.map(frameSpan),
    blackFrom: timing.cutToBlack === undefined ? undefined : F(timing.cutToBlack),
  };
};
