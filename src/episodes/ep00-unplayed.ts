// Episode 0: "Unplayed". The series introduction.
// Source beat: Persuasion. Anne Elliot was talked into the safe choice; Mira
// made hers (the city job). Gran's voicemail is the life she didn't pick.
//
// Situation: 2 a.m. in the city, in the rain. A job that takes everything,
//            bills she can't pay. "Sure. Why not."
// Turn:      the voicemails from Gran she never played. Gran's gone.
// Lands:     "Come home when you're tired, love. Not when you're finished."
//            "I'm tired, Gran."
// Arc beat:  the solicitor's letter: Gran left her the cottage. Thirty days of
//            vacation she never took, and a sticky note, the way Gran wrote
//            them: "30 days. Sell it. Pay it off. Leave." Then Willowmere,
//            and June: "You've got her face."
//
// Everything she reads is in the world (her phone, the letter, the pad),
// read in inserts, never a graphic over the picture.

import { after, scene, withCue, type MultiEpisode } from "../director/types";
import { flat, SEAT } from "../world/locations/flat";
import { square } from "../world/locations/square";

const city = scene({
  location: flat,
  time: "cityNight",
  ambience: "cityRain",
  extras: "none",
  tail: 3.2,
  cast: {
    mira: { start: "seat", heading: Math.PI, seat: SEAT.height, carry: null }, // at the desk, still in her work clothes
  },
  cues: [
    // Hook: Gran's voice over the city, before we know who she is.
    { at: 0.3, actor: "mira", id: "hook", do: "hear", voice: "gran", line: "Come home when you're tired, love.", emotion: "sad", intensity: 0.1 },
    // 2:14 a.m. The phone on the desk lights up. She picks it up and reads it.
    { at: 4.1, actor: "mira", do: "emote", emotion: "sad" },
    { at: 5.6, actor: "mira", id: "pickup", do: "carry", item: "phone", hand: "R" },
    { at: 5.6, actor: "mira", id: "read", do: "gesture", name: "readPhone", seconds: 4.4 },
    // Then she looks up, out at the rain, and answers nobody.
    { at: after("read", 0.2), actor: "mira", do: "look", target: "window" },
    { at: after("read", 1.0), actor: "mira", id: "sure", do: "say", line: "Sure. [beat] Why not.", emotion: "sad", intensity: -0.25 }, // resigned

    // The bills. Then the voicemails she never played.
    { at: after("sure", 0.5), actor: "mira", do: "look", target: "envelopes" },
    { at: after("sure", 0.7), actor: "mira", do: "emote", emotion: "worried" },
    { at: after("sure", 2.6), actor: "mira", do: "look", target: null },
    { at: after("sure", 2.6), actor: "mira", id: "vm", do: "gesture", name: "readPhone", seconds: 16.5 },
    { at: withCue("vm", 2.0), actor: "mira", id: "gran1", do: "hear", voice: "gran", line: "Hello, love, it's Gran. [beat] The roses are out. Tobin swears they're nothing to do with him. [beat] Ring me when you can.", emotion: "happy", intensity: -0.1 },
    { at: after("gran1", 1.2), actor: "mira", id: "gran2", do: "hear", voice: "gran", line: "Come home when you're tired, love. [pause] Not when you're finished.", emotion: "sad", intensity: 0.1 },
    { at: withCue("gran2", 1.0), actor: "mira", do: "emote", emotion: "sad" },
    { at: after("gran2", 1.4), actor: "mira", id: "tired", do: "say", line: "I'm tired, Gran.", emotion: "sad", intensity: 0.15 },
    { at: after("tired", 0.6), actor: "mira", do: "carry", item: null }, // the phone goes down

    // The letter. Then a decision, written down the way Gran wrote everything.
    { at: after("tired", 1.4), actor: "mira", do: "look", target: "letter" },
    { at: after("tired", 6.0), actor: "mira", do: "look", target: null },
    { at: after("tired", 6.0), actor: "mira", do: "emote", emotion: "suspicious" },
    { at: after("tired", 6.4), actor: "mira", id: "leave", do: "say", line: "I've got thirty days of vacation I never took.", emotion: "neutral", intensity: 0.1 },
    { at: after("leave", 0.1), actor: "mira", do: "emote", emotion: "suspicious" }, // decided
    { at: after("leave", 0.5), actor: "mira", id: "write", do: "gesture", name: "write", seconds: 3.6 },
  ],
  hide: [{ at: withCue("pickup"), prop: "phone" }],
  turn: withCue("gran1"), // the voicemails are from Gran, and she's gone
  holds: [
    { from: withCue("pickup"), to: withCue("sure") }, // reading the text
    { from: withCue("vm"), to: withCue("gran1") }, // three voicemails, none played
    { from: after("tired", 1.5), to: withCue("leave") }, // reading the letter
    { from: after("leave", 0), to: after("write", 3.2) }, // writing the note; the rain
  ],
  writing: [
    { at: 3.8, until: withCue("pickup"), on: "phone", message: { from: "Karen (Work)", body: "Client hated it. Start again? Need it by 9 🙂" } },
    { at: withCue("pickup"), until: after("read", 0), on: "mira", message: { from: "Karen (Work)", body: "Client hated it. Start again? Need it by 9 🙂" } },
    { at: withCue("vm"), until: after("tired", 0.6), on: "mira", voicemail: { from: "Gran", items: ["3 weeks ago · 0:41", "2 weeks ago · 0:12", "9 days ago · 9:40 PM"] } },
    { at: withCue("gran1"), until: after("gran1", 0), on: "mira", voicemail: { from: "Gran", items: ["3 weeks ago · 0:41", "2 weeks ago · 0:12", "9 days ago · 9:40 PM"], playing: 0 } },
    { at: withCue("gran2"), until: after("gran2", 0), on: "mira", voicemail: { from: "Gran", items: ["3 weeks ago · 0:41", "2 weeks ago · 0:12", "9 days ago · 9:40 PM"], playing: 2 } },
    { at: after("tired", 1.2), on: "letter", letter: { head: "Hart & Lowe · Solicitors", body: "…leaves her cottage in Willowmere to her granddaughter, Mira Lane." } },
    { at: withCue("write", 0.2), seconds: 3.2, on: "pad", note: "30 days. Sell it. Pay it off. Leave." },
  ],
  shots: [
    { at: 0, type: "wide", camera: "aerial", push: 0.4 }, // down through the rain to the one lit window
    { at: 3.9, type: "insert", target: "phone", height: 0.76, dist: 0.5, elevation: 1.35, still: true }, // top-down: the phone lights up
    { at: withCue("pickup", -0.3), type: "medium", actor: "mira", side: 1.2, dist: 1.6, elevation: 0.1, still: true }, // in profile from the bed, she picks it up
    { at: withCue("read", 1.0), type: "insert", target: { actor: "mira" }, still: true }, // over her shoulder: the message
    { at: after("read", 0.1), type: "wide", camera: "outside", still: true }, // through the wet glass: she looks up at the rain
    { at: after("sure", 0.3), type: "insert", target: [0.83, -1.12], height: 0.78, from: 0.15, dist: 0.85, elevation: 0.75, still: true }, // FINAL NOTICE, and the cream one
    { at: withCue("vm", 0.4), type: "insert", target: { actor: "mira" }, still: true }, // the voicemail list: three from Gran
    { at: withCue("gran1", 1.6), type: "close", actor: "mira", side: -0.25, dist: 1.3, elevation: 0.3, still: true }, // through the glass, from above: her face, bowed over the phone, while Gran talks
    { at: withCue("gran2", -0.6), type: "insert", target: { actor: "mira" }, from: 0.3, still: true }, // the last one: nine days ago
    { at: withCue("gran2", 1.4), type: "medium", actor: "mira", side: -0.5, elevation: 0.25, still: true }, // from above: small on her stool
    { at: withCue("tired", -0.3), type: "close", actor: "mira", push: 0.1 },
    { at: after("tired", 0.5), type: "wide", camera: "corner", still: true }, // the whole tiny room
    { at: after("tired", 1.5), type: "insert", target: "letter", height: 0.74, dist: 0.42, elevation: 1.3, still: true }, // the letter
    { at: withCue("leave", -0.2), type: "medium", actor: "mira", side: 1.3, dist: 1.7, elevation: -0.05, still: true }, // in profile, a touch low: decided
    { at: withCue("write", 0.1), type: "insert", target: "pad", height: 0.77, dist: 0.36, elevation: 1.35, still: true }, // her hand, Gran's habit: a sticky note
    { at: after("write", 1.2), type: "wide", camera: "outside", still: true },
  ],
  sfx: [
    { at: 3.8, sound: "buzz" },
    { at: after("sure", 0.3), sound: "impact" }, // the bills, and the cream envelope
    { at: after("tired", 1.5), sound: "impact" }, // the letter: the cottage is hers
  ],
  music: [
    { at: 0, mood: "none" },
    { at: withCue("gran1", 0.3), mood: "tender" },
    { at: after("gran1", 0), mood: "none" }, // silence, then the line that lands
    { at: withCue("gran2", 0.4), mood: "tender" },
    { at: withCue("tired", 0.2), motif: "mira" },
  ],
});

const village = scene({
  location: square,
  time: "dawn",
  extras: "none", // nobody's up yet
  cast: {
    mira: { start: "southEdge", carry: { item: "suitcase", hand: "R" } },
    june: { start: "bakeryDoor", heading: Math.PI }, // unlocking her door
  },
  cues: [
    { at: 0.4, actor: "mira", do: "walk", to: [2.3, -0.2], speed: 0.8, thenFace: { actor: "june" } },
    { at: 0.4, actor: "mira", do: "emote", emotion: "worried" },
    { at: 4.2, actor: "june", do: "face", target: { actor: "mira" } }, // she stops. Stares.
    { at: 4.4, actor: "june", do: "emote", emotion: "surprised" },
    { at: 5.6, actor: "june", id: "face", do: "say", line: "Oh. [beat] You've got her face.", emotion: "sad", intensity: 0.05 },
    { at: after("face", 0.4), actor: "mira", id: "long", do: "say", line: "I won't be staying long.", emotion: "neutral", intensity: -0.1 },
    { at: after("long", 0.4), actor: "june", id: "first", do: "say", line: "Nobody does. [beat] At first.", emotion: "happy", intensity: -0.15 },
    { at: after("first", 0.5), actor: "june", do: "face", target: Math.PI }, // back to her door
    { at: after("first", 0.1), actor: "mira", do: "emote", emotion: "sad" }, // held on her face, then black
  ],
  shots: [
    { at: 0, type: "wide", camera: "lowSouth", still: true }, // low: the village above her
    { at: 4.0, type: "ots", over: "mira", toward: "june", still: true },
    { at: withCue("face", -0.2), type: "close", actor: "june", still: true },
    { at: withCue("long", -0.1), type: "close", actor: "mira", still: true },
    { at: withCue("first", -0.1), type: "close", actor: "june", push: 0.1 },
    { at: after("first", 0.4), type: "medium", actor: "mira", elevation: -0.12, still: true }, // alone in the square, suitcase in hand
  ],
  sfx: [
    { at: 0, sound: "bus" }, // the bus pulling away, heard not seen
    { at: after("first", 1.2), sound: "sting" },
  ],
  music: [{ at: withCue("first", 0), mood: "tender" }],
  cutToBlack: after("first", 1.2), // her face, held, then black
});

export const ep00Unplayed: MultiEpisode = {
  id: "Ep00-Unplayed",
  title: "Unplayed",
  part: 0,
  scenes: [city, village] as unknown as MultiEpisode["scenes"],
  endCard: "Part 1: Thirty Days",
  publish: {
    titles: ["She never played her gran's voicemails.", "Come home when you're tired. Not when you're finished.", "3 voicemails. All from Gran. None played."],
    source: "Inspired by Persuasion (Jane Austen, 1817): the safe choice, and the life it cost.",
    pinned: "Who's the voicemail you keep meaning to play? 📱",
    hashtags: ["#Willowmere", "#cozy", "#shortstory", "#animation", "#Persuasion", "#JaneAusten", "#booktok"],
  },
};
