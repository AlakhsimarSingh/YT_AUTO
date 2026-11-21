// Episode 2: "Notes"
// Source beat: Persuasion. A daughter walking through rooms full of
// memories. Plus one plant from Great Expectations: the stopped clock (paid
// off in Ep 7).
//
// Situation: the cottage is full of Gran's notes. Her own goes up among
//            them: "Day one."
// Turn:      they aren't reminders for Gran. "These aren't for her. They're for me."
// Lands:     "You never once asked me to stay. You just left notes."
// Arc beat:  a buyer, Hollins Developments. The note on the kettle:
//            "Don't sell it to them."
// Clue:      a tiny brass tag on the stopped clock's key, stamped "T."

import { after, scene, withCue, type MultiEpisode } from "../director/types";
import { kitchen } from "../world/locations/kitchen";

const kitchenScene = scene({
  location: kitchen,
  time: "blue",
  tail: 5.0, // after her last line: the kettle note on its own, then the end card
  cast: {
    mira: { start: "atKettle", carry: null },
  },
  cues: [
    // Hook: her own note goes up among Gran's.
    { at: 0.1, actor: "mira", do: "gesture", name: "point", seconds: 1.3 }, // pressing it onto the cupboard
    { at: 0.3, actor: "mira", id: "dayone", do: "say", line: "Day one.", emotion: "neutral", intensity: -0.1 },
    { at: 3.2, actor: "mira", do: "look", target: "mugs" },
    // She reads Gran's notes aloud, half to herself.
    { at: 4.4, actor: "mira", id: "blueone", do: "say", line: "Mugs. [beat] Not the blue one.", emotion: "happy", intensity: -0.2 },
    { at: after("blueone", 0.4), actor: "mira", id: "laugh", do: "say", line: "She never let me use the blue one.", emotion: "happy" }, // almost a laugh

    // The notes. Everywhere.
    { at: after("laugh", 0.6), actor: "mira", do: "face", target: "stairsNote" },
    { at: after("laugh", 0.6), actor: "mira", do: "look", target: null },
    { at: after("laugh", 1.4), actor: "mira", id: "creaks", do: "say", line: "Third step creaks. Skip it.", emotion: "neutral", intensity: -0.1 },
    { at: after("creaks", 0.4), actor: "mira", do: "face", target: "keyNote" },
    { at: after("creaks", 1.0), actor: "mira", id: "frog", do: "say", line: "Spare key's under the frog.", emotion: "neutral", intensity: -0.1 },
    { at: after("frog", 0.4), actor: "mira", do: "face", target: "clockNote" },
    { at: after("frog", 1.0), actor: "mira", id: "clock", do: "say", line: "The clock's stopped. Leave it.", emotion: "sad", intensity: -0.1 },
    { at: after("clock", 0.6), actor: "mira", do: "emote", emotion: "sad" },
    { at: after("clock", 0.8), actor: "mira", do: "walk", to: "floor", speed: 0.9, thenFace: 0 },
    { at: after("clock", 3.8), actor: "mira", do: "sit", seat: 0 },

    // The turn: they're not reminders. They're for someone who lives here.
    { at: after("clock", 5.0), actor: "mira", id: "forme", do: "say", line: "These aren't for her. [beat] They're for me.", emotion: "sad" },
    { at: after("forme", 0.9), actor: "mira", id: "knew", do: "say", line: "You knew I'd come.", emotion: "sad", intensity: -0.1 },
    { at: after("knew", 1.0), actor: "mira", id: "lands", do: "say", line: "You never once asked me to stay. [pause] You just left notes.", emotion: "sad", intensity: 0.25 },

    // Arc beat: the estate agent. And Gran's last word on it.
    { at: after("lands", 1.4), actor: "mira", id: "dan", do: "carry", item: "phone", hand: "R" },
    { at: after("lands", 1.4), actor: "mira", id: "read", do: "gesture", name: "readPhone", seconds: 5.8 },
    { at: after("read", 0.2), actor: "mira", do: "carry", item: null }, // the phone goes down on the floor
    { at: after("read", 0.4), actor: "mira", do: "look", target: "kettleNote" },
    { at: after("read", 0.6), actor: "mira", do: "emote", emotion: "worried" },
    { at: after("read", 1.6), actor: "mira", id: "them", do: "say", line: "Don't sell it to them.", emotion: "worried", intensity: -0.2 }, // reading the kettle note
  ],
  // Day 1 of 30: her own note, up among Gran's, the first day crossed off.
  turn: withCue("forme"),
  holds: [
    { from: after("dayone", 0), to: withCue("blueone") }, // her note, then the kitchen
    { from: after("clock", 0), to: after("clock", 4.0) }, // she slides down to the floor
    { from: withCue("dan"), to: withCue("them") }, // reading the text, then the kettle
  ],
  cutToBlack: after("them", 1.8),
  writing: [
    { at: 0, on: "myNote", note: "30 days. Sell it. Pay it off. Leave.", tally: { of: 30, crossed: 1 } },
    { at: withCue("dan"), until: after("read", 0.2), on: "mira", message: { from: "Dan · Pemberton & Cole", body: "Great news! A buyer's interested already: Hollins Developments 🙂", time: "6:42" } },
  ],
  shots: [
    { at: 0, type: "insert", target: "myNote", height: 1.74, dist: 0.42, still: true }, // her note among Gran's: day 1 of 30
    { at: 3.1, type: "wide", camera: "room", still: true },
    { at: withCue("blueone", -1.2), type: "insert", target: "mugs", height: 1.78, from: 0.55, dist: 0.6, still: true },
    { at: withCue("laugh", 0), type: "close", actor: "mira" },
    { at: withCue("creaks", -0.5), type: "insert", target: "stairsNote", height: 0.95, from: 0.6, dist: 0.65, elevation: -0.15, still: true },
    { at: withCue("frog", -0.5), type: "insert", target: "keyNote", height: 1.3, from: -Math.PI / 2 - 0.5, dist: 0.6, push: 0.12 },
    { at: withCue("clock", -0.5), type: "insert", target: "clockNote", height: 1.65, from: -Math.PI / 2 + 0.35, dist: 1.2, elevation: -0.3, still: true }, // looking up at the stopped clock
    { at: after("clock", 0.8), type: "wide", camera: "corner", follow: "mira", still: true }, // high in the corner: she's small in the room
    { at: withCue("forme", -0.4), type: "medium", actor: "mira", elevation: 0.3, still: true }, // on the floor, from above
    { at: withCue("lands", 0), type: "close", actor: "mira", push: 0.12 },
    { at: withCue("read", 0.6), type: "insert", target: { actor: "mira" }, still: true }, // the message, in her hand
    { at: after("read", 0.1), type: "insert", target: "kettleNote", height: 1.02, from: 0.25, dist: 0.75, push: 0.2 },
  ],
  music: [
    { at: 0, mood: "none" },
    { at: withCue("lands", 0.2), mood: "tender" },
    { at: withCue("lands", 0.8), motif: "mira" },
  ],
  sfx: [
    { at: after("lands", 1.0), sound: "buzz" },
    { at: after("clock", 4.0), sound: "whoosh" }, // into "they're for me"
    { at: after("read", 0.2), sound: "whoosh" }, // to the kettle note
    { at: after("them", 0.5), sound: "whistle" },
  ],
});

export const ep02Notes: MultiEpisode = {
  id: "Ep02-Notes",
  title: "Notes",
  part: 2,
  scenes: [kitchenScene] as unknown as MultiEpisode["scenes"],
  endCard: "Part 3: Stolen",
  publish: {
    titles: ["Her gran left notes all over the house. They weren't for her.", "You never once asked me to stay", "Day one of thirty."],
    source: "Inspired by Persuasion (Jane Austen, 1817): the rooms that remember. And the stopped clock from Great Expectations (Charles Dickens, 1861).",
    pinned: "What's the one note you'd leave for someone you love? 📝",
    hashtags: ["#Willowmere", "#cozy", "#shortstory", "#animation", "#Persuasion", "#JaneAusten", "#booktok"],
  },
};
