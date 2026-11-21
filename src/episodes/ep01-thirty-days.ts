// Episode 1: "Thirty Days"
// Source beat: Persuasion. A family forced by debt to let go of their home.
//
// Situation: Mira hammers in a FOR SALE sign, on the phone to the estate
//            agent: her gran's cottage, a month to sell, thirty days.
// Turn:      Pip: "But your gran said she'd never sell. She told everyone."
// Crack:     Tobin knew Gran better than he lets on: "Your gran would have
//            laughed at that."
// Cliffhanger: on the cottage door, at eye level, in Gran's hand: "Took you
//            long enough."
// Clue:      an apricot rose bush by Gran's door: the colour only Tobin grows.

import { after, scene, withCue, type MultiEpisode } from "../director/types";
import { garden } from "../world/locations/garden";

const SIGN: [number, number] = [1.55, 0.95];

const outside = scene({
  location: garden,
  time: "golden",
  tail: 1.0,
  cast: {
    mira: { start: "atSign", carry: { item: "mallet", hand: "R" }, phone: true },
    pip: { start: "road" },
    tobin: { start: "tobinRoses", carry: { item: "wateringCan", hand: "R" } }, // side-on, watering
  },
  cues: [
    // Hook: the mallet, before a word is said. She's on the phone to the
    // estate agent, and every line tells us where we are and why.
    { at: 0, actor: "mira", do: "gesture", name: "hammer", seconds: 3.4 },
    { at: 0, actor: "tobin", do: "gesture", name: "water", seconds: 45 },
    { at: 0.5, actor: "mira", id: "call1", do: "say", line: "Yeah, I'm at my gran's cottage now. The sign's going in.", emotion: "neutral", intensity: 0.1 },
    { at: after("call1", 0.35), actor: "mira", id: "call2", do: "say", line: "No, Dan, I don't need to look round it again. I spent every summer here.", emotion: "worried", intensity: -0.1 },
    { at: after("call2", 0.3), actor: "mira", id: "call3", do: "say", line: "How long to sell? [pause] A month? [pause] Good. I've only got thirty days.", emotion: "neutral", intensity: 0.1 },
    { at: after("call3", 0.3), actor: "mira", do: "phone", on: false },

    // Pip, at a run.
    { at: withCue("call3", 0.2), actor: "pip", do: "walk", to: "pipStop", speed: 2.0, thenFace: { actor: "mira" } },
    { at: withCue("ellen", -0.6), actor: "mira", do: "face", target: { actor: "pip" } },
    { at: after("call3", 0.65), actor: "pip", id: "ellen", do: "say", line: "Are you Ellen's granddaughter? The one from the city?", emotion: "happy", intensity: 0.1 },
    { at: after("ellen", 0.2), actor: "mira", id: "hi", do: "say", line: "Yes. [beat] I'm Mira. Hi.", emotion: "surprised", intensity: -0.2 },
    { at: after("hi", 0.2), actor: "pip", id: "talking", do: "say", line: "Everyone's talking about you! June at the bakery says you're staying.", emotion: "happy", intensity: 0.1 },
    { at: after("talking", 0.2), actor: "mira", id: "selling", do: "say", line: "I'm not staying. I'm selling the house.", emotion: "neutral" },
    { at: withCue("never", -0.5), actor: "pip", do: "look", target: SIGN },
    { at: after("selling", 0.2), actor: "pip", id: "never", do: "say", line: "But your gran said she'd never sell. She told everyone.", emotion: "sad", intensity: 0.1 },
    { at: withCue("never", 1.6), actor: "pip", do: "look", target: { actor: "mira" } },
    { at: after("never", 0.6), actor: "mira", id: "nothere", do: "say", line: "Well. [beat] She's not here any more.", emotion: "sad", intensity: 0.15 },
    { at: withCue("nothere", 1.0), actor: "pip", do: "emote", emotion: "sad" },
    { at: after("nothere", 0.3), actor: "mira", do: "emote", emotion: "sad" }, // she wishes she hadn't
    { at: after("nothere", 1.2), actor: "pip", do: "walk", to: "road", speed: 1.3 },

    // Tobin, over the fence, doesn't look up.
    { at: after("nothere", 1.3), actor: "tobin", id: "crooked1", do: "say", line: "Your sign's crooked.", emotion: "neutral", intensity: 0.1 },
    { at: withCue("crooked1", 0.3), actor: "mira", do: "face", target: { actor: "tobin" } },
    { at: after("crooked1", 0.4), actor: "mira", id: "hello", do: "say", line: "Hello to you too, Tobin.", emotion: "angry", intensity: -0.3 },
    { at: after("hello", 0.3), actor: "tobin", id: "crooked2", do: "say", line: "It's crooked. [beat] Your gran would have laughed at that.", emotion: "happy", intensity: -0.1 },
    { at: after("crooked2", 0.5), actor: "mira", do: "look", target: SIGN },
    { at: after("crooked2", 0.9), actor: "mira", do: "emote", emotion: "neutral" },

    // Up the path to the house. Gran has left a note on the door.
    { at: after("crooked2", 2.2), actor: "mira", do: "walk", to: "atDoor", speed: 1.0, thenFace: "doorNote" },
    { at: after("crooked2", 7.0), actor: "mira", do: "look", target: "doorNote" },
    { at: after("crooked2", 7.6), actor: "mira", do: "emote", emotion: "surprised" },
  ],
  writing: [{ at: 0, on: "doorNote", note: "Took you long enough." }],
  cutToBlack: after("crooked2", 10.5),
  // Gran swore she'd never sell: the story turns.
  turn: withCue("never"),
  tension: [{ from: withCue("crooked1"), to: after("crooked2", 0) }],
  holds: [{ from: after("crooked2", 0), to: after("crooked2", 10.5) }], // the sign; the walk up to the house; the note
  shots: [
    { at: 0, type: "insert", target: SIGN, height: 0.5, from: 1.15, dist: 1.0, elevation: -0.12, still: true }, // low, side-on and locked off: the mallet comes down into frame
    { at: withCue("call1", 0.8), type: "medium", actor: "mira", side: 0.8, elevation: -0.1 }, // three-quarter front from the road side, a touch low: she means business
    { at: withCue("call2", -0.1), type: "close", actor: "mira", still: true },
    { at: withCue("call3", -0.1), type: "wide", camera: "establishing", still: true }, // the cottage, the sign, and the road Pip comes up
    { at: withCue("ellen", -1.4), type: "wide", camera: "establishing", follow: "pip", still: true }, // the camera stays put and pans with Pip up the path
    { at: withCue("ellen", 0), type: "two", actors: ["pip", "mira"], still: true },
    { at: withCue("talking", 0), type: "close", actor: "pip", still: true },
    { at: withCue("selling", 0), type: "close", actor: "mira" },
    { at: withCue("never", 0), type: "medium", actor: "pip", still: true },
    { at: withCue("nothere", 0), type: "close", actor: "mira" },
    { at: withCue("nothere", 1.3), type: "medium", actor: "pip", elevation: 0.35, still: true }, // as it lands, on Pip, from above: her face falls
    { at: withCue("crooked1", -0.3), type: "medium", actor: "tobin", side: 1.2, still: true }, // in profile: he doesn't look up from his roses
    { at: withCue("hello", 0), type: "medium", actor: "mira" }, // three metres and a fence apart: singles, not a two-shot
    { at: withCue("crooked2", 0), type: "close", actor: "tobin", still: true },
    { at: withCue("crooked2", 1.6), type: "close", actor: "mira", still: true }, // "your gran would have laughed": on her
    { at: after("crooked2", 0.6), type: "insert", target: SIGN, height: 0.45, from: 0.2, dist: 1.6, still: true }, // level and held: it IS crooked
    { at: after("crooked2", 2.4), type: "wide", camera: "establishing", follow: "mira", still: true }, // up the path to Gran's door
    { at: after("crooked2", 7.0), type: "insert", target: "doorNote", height: 1.3, from: 0.5, dist: 0.45, still: true }, // in Gran's hand, waiting for her
  ],
  music: [
    { at: 0.4, mood: "light" },
    { at: withCue("nothere", 0), mood: "none" },
    { at: withCue("crooked1", 0), motif: "tobin" },
    { at: after("crooked2", 2.2), mood: "tender" },
    { at: after("crooked2", 6.8), mood: "none" }, // silence for the note
  ],
  sfx: [{ at: after("crooked2", 9.0), sound: "sting" }],
});

export const ep01ThirtyDays: MultiEpisode = {
  id: "Ep01-ThirtyDays",
  title: "Thirty Days",
  part: 1,
  // Each scene is type-checked against its own location above; the list is general.
  scenes: [outside] as unknown as MultiEpisode["scenes"],
  endCard: "Part 2: Notes",
  publish: {
    titles: ["She came to sell her gran's house. Her gran had other plans.", "Took you long enough.", "30 days to sell it. Then she's gone."],
    source: "Inspired by Persuasion (Jane Austen, 1817): a home given up to debt.",
    pinned: "Who's the person you keep meaning to visit? 🏡",
    hashtags: ["#Willowmere", "#cozy", "#shortstory", "#animation", "#Persuasion", "#JaneAusten", "#booktok"],
  },
};
