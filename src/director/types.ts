// The episode script format. An episode is written as data: who is on set,
// what each of them does and when, and which camera shot is live. The
// director (compile.ts) turns it into frame-exact poses, camera and subtitles.

import type { OffscreenVoice } from "../audio/voices";
import type { CastId } from "../characters/cast";
import type { Emotion } from "../characters/expressions";
import type { CarryItem, GestureName } from "../characters/types";
import type { Vec2 } from "../lib/geom";
import type { TimeOfDay } from "../lib/palette";
import type { Location } from "../world/locations/types";
import type { Writing } from "../world/writing";
import type { Extra } from "./extras";

// Where something is: a location mark by name, a point, or another actor.
export type Place<M extends string> = M | Vec2;
export type Target<M extends string, A extends string> = Place<M> | { actor: A };

export type Action<M extends string, A extends string> =
  | { do: "walk"; to: Place<M>; via?: Place<M>[]; speed?: number; thenFace?: Target<M, A> | number }
  | { do: "face"; target: Target<M, A> | number }
  | { do: "look"; target: Target<M, A> | null } // head only; null = look straight ahead
  | { do: "emote"; emotion: Emotion }
  | { do: "gesture"; name: GestureName; seconds?: number }
  // intensity: push the delivery further (+) or pull it back (-), about -0.3..0.6.
  // take: a different take of the same line (another random seed).
  | { do: "say"; line: string; seconds?: number; emotion?: Emotion; intensity?: number; take?: number }
  // Someone who isn't on screen, heard through the actor's phone (a
  // voicemail): their voice, phone-filtered, with their own subtitle.
  | { do: "hear"; voice: OffscreenVoice; line: string; seconds?: number; emotion?: Emotion; intensity?: number; take?: number }
  | { do: "carry"; item: CarryItem | null; hand?: "L" | "R" } // pick something up (or put it down: null)
  | { do: "phone"; on: boolean } // phone wedged at the ear (to read one, carry "phone" and gesture "readPhone")
  | { do: "sit"; seat?: number } // sit down where you are (seat height in m; 0 = the floor)
  | { do: "stand" };

// Shot types. Framing is computed from where the actors are each frame.
// Lens options any shot can take. `still`: locked off on a tripod (no push,
// no handheld sway). `elevation`: radians above (+, looking down) or below
// (-, looking up) the subject. `dutch`: roll in radians, for unease.
export type Lens = { still?: boolean; elevation?: number; dutch?: number };

export type Shot<M extends string, A extends string> = Lens &
  (
    | { type: "wide"; camera: string; push?: number; follow?: A } // a named location camera; `follow` pans (doesn't move) to keep an actor in frame
    // Close on an object: a place, or what an actor is holding (their phone's
    // screen), seen from above: `from` tips the lens out toward the holding
    // hand's side (default 0.55 rad), clear of their head.
    | { type: "insert"; target: Place<M> | { actor: A }; height?: number; dist?: number; from?: number; push?: number }
    // `dist`: nearer than the standard (2.6 m medium, 2 m close) for a small
    // room; the lens widens to keep the framing.
    | { type: "medium"; actor: A; side?: number; dist?: number; push?: number }
    | { type: "close"; actor: A; side?: number; dist?: number; push?: number }
    // Staggered two-shot: the camera sits off the perpendicular (by `angle`,
    // toward the second actor), so the second is near the lens and the first
    // faces it. Side-by-side doesn't fit a 9:16 frame.
    | { type: "two"; actors: [A, A]; side?: 1 | -1; angle?: number; push?: number }
    | { type: "ots"; over: A; toward: A; push?: number } // over-the-shoulder
  );

// When a cue happens: seconds from the start, or relative to another cue
// (by its id) so dialogue timing survives voice lines changing length.
//   after("accuse", 0.4): 0.4s after the cue "accuse" ends (a line, a gesture)
//   withCue("accuse", 1): 1s after the cue "accuse" starts
export type When = number | { after: string; plus?: number } | { with: string; plus?: number };
export const after = (id: string, plus = 0.35): When => ({ after: id, plus });
export const withCue = (id: string, plus = 0): When => ({ with: id, plus });

export type Cue<M extends string, A extends string> = { at: When; actor: A; id?: string } & Action<M, A>;

export type Episode<M extends string = string, A extends CastId = CastId> = {
  id: string; // composition id, e.g. "Ep02-ColdOpen"
  title: string;
  part: number;
  location: Location & { marks: Record<M, unknown> };
  seconds?: number; // default: last line + room for the end card
  fps?: number;
  // Mark names are inferred from the location and actor names from the cast;
  // everywhere else they're only checked (NoInfer), so a typo is an error.
  cast: {
    [K in A]: {
      start: Place<NoInfer<M>>;
      heading?: number | Target<NoInfer<M>, NoInfer<A>>;
      carry?: { item: CarryItem; hand: "L" | "R" } | null; // what they're holding at the start (null = nothing)
      phone?: boolean;
      seat?: number; // already sitting at the start, at this seat height
    };
  };
  cues: Cue<NoInfer<M>, NoInfer<A>>[]; // times in seconds from the start
  shots: ({ at: When } & Shot<NoInfer<M>, NoInfer<A>>)[];
  endCard?: string; // e.g. "To be continued"
  // Time of day / weather: golden (default) = warmth, pretending; blue =
  // honesty, longing; night = revelations; rain = conflict.
  time?: TimeOfDay;
  // For posting: title options (questions work best), the source book beat,
  // a question to pin in the comments, and hashtags. See docs/DISTRIBUTION.md.
  publish?: { titles: string[]; source: string; pinned: string; hashtags: string[] };
  // Sound effects at moments in the scene (hammer strikes are added automatically).
  sfx?: { at: When; sound: Sfx }[];
  // Story text in the world, read in an insert: on an actor's phone (`on`:
  // the actor, who must be holding it) or a set prop that can show writing
  // (`on`: one of the location's `surfaces`). Shown for `seconds`, or
  // `until` a moment (a voicemail playing until the line ends), or to the end
  // of the scene. A note is written over that time, and then stays.
  writing?: ({ at: When; seconds?: number; until?: When; on: NoInfer<A> | string } & Writing)[];
  // Props in the set that go away (picked up, opened) at a moment.
  hide?: { at: When; prop: string }[];
  // The background sound, if not the one that goes with the time of day.
  ambience?: Ambience;
  // The score: each mood cue switches the music until the next mood cue
  // ("none" is a deliberate silence; the ambience keeps playing). A motif cue
  // plays a character's few-note theme on top, for their big moment. Every
  // episode ends on the Willowmere theme under the end card.
  music?: ({ at: When; mood: Mood } | { at: When; motif: CastId })[];
  // Background villagers: the location's usual crowd (default), nobody, or a custom list.
  extras?: "location" | "none" | Extra[];
  // Pace (checked by the QA; see "Keep them watching" in docs/SCRIPTING.md):
  // `turn`: the moment the story turns; it must come by the middle of the episode.
  turn?: When;
  // `tension`: stretches of confrontation, cut fast (no shot longer than 3 s).
  tension?: { from: When; to: When }[];
  // `holds`: silences that are meant (reading a letter, a look): allowed past the dead-air limit.
  holds?: { from: When; to: When }[];
  // `cutToBlack`: the picture cuts to black here, for a hard ending.
  cutToBlack?: When;
};

export type Mood = "light" | "tension" | "tender" | "none";
// whoosh: into a reveal · impact: a low hit as it lands · sting: the cliffhanger
// chord · heartbeat: under a confrontation (8 s).
export type Sfx = "thunk" | "buzz" | "whistle" | "bus" | "whoosh" | "impact" | "sting" | "heartbeat";
export type Ambience = "village" | "evening" | "rain" | "cityRain" | "clocks" | "stream";


// --- multi-scene episodes ----------------------------------------------------
// An episode can be a sequence of scenes (garden, then kitchen), each with its
// own location, time of day, cast, cues and shots, joined by cuts. Scene
// timings are relative to the scene's start.

export type Scene<M extends string = string, A extends CastId = CastId> = Omit<Episode<M, A>, "id" | "title" | "part" | "endCard" | "publish"> & {
  tail?: number; // seconds held after the scene's last line before the cut (default 0.8)
};

export type MultiEpisode = {
  id: string;
  title: string;
  part: number;
  endCard?: string;
  publish?: Episode["publish"];
  fps?: number;
  scenes: Scene[];
};

export type AnyEpisode = Episode | MultiEpisode;
export const isMulti = (ep: AnyEpisode): ep is MultiEpisode => "scenes" in ep;

// Type-checks one scene's mark and actor names against its own location.
export const scene = <M extends string, A extends CastId>(
  s: Scene<M, A> & { location: { marks: Record<M, unknown> } },
): Scene<M, A> => s;

// Lets an episode file get full type checking on mark and actor names.
export const episode = <M extends string, A extends CastId>(
  ep: Episode<M, A> & { location: { marks: Record<M, unknown> } },
): Episode<M, A> => ep;
