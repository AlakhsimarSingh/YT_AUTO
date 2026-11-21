// Episode 3: "Stolen"
// Source beat: Cranford. Too proud to be poor (Miss Matty and the
// town's "elegant economy").
//
// Situation: June's festival pie has been stolen from the bakery sill, and
//            she knows who did it.
// Turn:      there never was a pie. June couldn't afford the butter, and
//            Tobin knew. He takes the blame so she doesn't have to say it:
//            "Fine. I ate it. Bit dry, though."
// Lands:     "It's easier to be robbed than to be broke."
// Arc beat:  "That's what your gran said. Forty years ago."
// Cliffhanger: Julian Hollins, of Hollins Developments, who already knows
//            her name: "I hear you've got a cottage to sell." Cut to black.
//
// Lines are timed off each other (after / withCue), so the scene keeps its
// rhythm whatever length the generated voices come out.

import { after, episode, withCue } from "../director/types";
import { square } from "../world/locations/square";

export const ep03Stolen = episode({
  id: "Ep03-Stolen",
  title: "Stolen",
  part: 3,
  location: square,
  cast: {
    june: { start: "bakeryDoor" },
    mira: { start: "southEdge" },
    mayor: { start: [7.8, 0.4], heading: -Math.PI / 2 },
    tobin: { start: "wellSide", carry: { item: "mallet", hand: "R" } }, // back to the square, fixing the well
    hollins: { start: [11.4, 2.9], heading: -Math.PI / 2 }, // out of sight down the east lane, until the end
  },
  cues: [
    // Hook: her voice over the empty tin, in the first second.
    // Two takes so it builds: quiet disbelief, then rising alarm.
    { at: 0.3, actor: "june", id: "no1", do: "say", line: "No...", emotion: "worried", intensity: -0.2 },
    { at: after("no1", 0.4), actor: "june", id: "nono", do: "say", line: "No, no, no. Where is it?", emotion: "surprised", intensity: 0.45 },
    // June finds the empty tin.
    { at: 0.8, actor: "june", do: "walk", to: "sill", speed: 0.9, thenFace: "pie" },
    { at: 3.0, actor: "june", do: "look", target: "pie" },
    { at: 3.2, actor: "june", do: "emote", emotion: "surprised" },
    { at: after("nono", 0.3), actor: "june", id: "taken", do: "say", line: "Someone took it.", emotion: "angry", intensity: 0.1 },
    { at: after("taken", 0.1), actor: "june", do: "face", target: "center" },
    { at: after("taken", 0.15), actor: "june", do: "look", target: null },
    { at: after("taken", 0.3), actor: "june", id: "sill", do: "say", line: "My pie! [beat] Right off my window!", emotion: "angry", intensity: 0.2 },
    { at: withCue("sill", 0.2), actor: "june", do: "gesture", name: "handsOnHips", seconds: 3.2 },

    // Mira, new in town, walks into the middle of it.
    { at: 2.2, actor: "mira", do: "walk", to: "center", speed: 1.0, thenFace: { actor: "june" } },

    // The Mayor arrives, already panicking.
    { at: withCue("sill", 0), actor: "mayor", do: "walk", to: [4.1, -1.9], via: [[6.3, -0.6]], speed: 1.3, thenFace: { actor: "june" } },
    { at: after("sill", 1.2), actor: "mayor", id: "judging", do: "say", line: "Gone? But that pie was for the festival!", emotion: "worried", intensity: 0.3 },
    { at: withCue("judging", 0.4), actor: "june", do: "face", target: { actor: "mayor" } },
    { at: after("judging", 0.3), actor: "june", id: "iknow", do: "say", line: "I know what it was for, Bramble.", emotion: "angry", intensity: -0.15 },

    // The accusation.
    { at: after("iknow", 0.7), actor: "june", id: "who", do: "say", line: "And I know who took it.", emotion: "suspicious" },
    { at: withCue("who", 0.1), actor: "june", do: "look", target: { actor: "tobin" } },
    { at: withCue("who", 0.5), actor: "mayor", do: "look", target: { actor: "tobin" } },
    { at: withCue("who", 0.7), actor: "mira", do: "look", target: { actor: "tobin" } },
    { at: withCue("who", 0.8), actor: "mira", do: "emote", emotion: "worried" },
    { at: withCue("t74", 0.2), actor: "june", do: "emote", emotion: "angry" }, // glaring while he jokes

    // Tobin doesn't even turn round: he keeps tapping at the well.
    { at: withCue("t74", -1.0), actor: "tobin", do: "gesture", name: "hammer", seconds: 5.6 },
    { at: after("who", 0.9), actor: "tobin", id: "t74", do: "say", line: "I'm seventy-four, June.", intensity: -0.1 },
    { at: after("t74", 0.25), actor: "tobin", id: "eat", do: "say", line: "If I took your pie, I'd eat it right in front of you.", emotion: "happy" },

    // He turns. Looks at her. And understands.
    { at: after("eat", 0.6), actor: "tobin", do: "face", target: { actor: "june" } },
    { at: after("eat", 1.0), actor: "tobin", do: "emote", emotion: "neutral" },
    { at: after("eat", 2.1), actor: "tobin", id: "took", do: "say", line: "Fine. [beat] I ate it.", intensity: -0.2 },
    { at: withCue("took", 0.5), actor: "june", do: "emote", emotion: "sad" },
    { at: after("took", 0.5), actor: "tobin", id: "dry", do: "say", line: "Bit dry, though.", emotion: "happy" },
    { at: withCue("dry", 0.3), actor: "tobin", do: "gesture", name: "shrug", seconds: 1.8 },

    { at: after("dry", 0.5), actor: "mayor", id: "six", do: "say", line: "Six days! We've got six days!", emotion: "worried", intensity: 0.35 },
    { at: after("six", 0.2), actor: "mayor", do: "walk", to: [9.6, 1.2], via: [[6.4, -0.4]], speed: 1.3 },

    // The reveal: Mira saw the tin.
    { at: withCue("six", 0.6), actor: "mira", do: "walk", to: "bySill", speed: 1.2, thenFace: { actor: "june" } },
    { at: after("six", 2.2), actor: "june", do: "face", target: { actor: "mira" } },
    { at: after("six", 3.0), actor: "mira", id: "clean", do: "say", line: "The tin's clean. [beat] Not a crumb.", intensity: -0.2 },
    { at: withCue("clean", -0.4), actor: "mira", do: "emote", emotion: "worried" }, // gently, not an accusation
    { at: withCue("clean", 0), actor: "june", do: "look", target: { actor: "mira" } },
    { at: after("clean", 0.35), actor: "mira", id: "nobody", do: "say", line: "There was never a pie. [beat] Was there?", intensity: -0.2 },

    { at: after("nobody", 0.6), actor: "june", do: "look", target: "pie" },
    { at: after("nobody", 1.3), actor: "june", id: "butter", do: "say", line: "Butter's gone up again.", emotion: "sad" },
    { at: after("butter", 0.5), actor: "june", do: "look", target: { actor: "mira" } },
    { at: after("butter", 0.9), actor: "june", id: "lands", do: "say", line: "It's easier to be robbed than to be broke." },
    { at: withCue("lands", 0.8), actor: "mira", do: "emote", emotion: "sad" },

    // Across the square, Tobin lifts a hand. Then back to his well.
    { at: after("lands", 0.4), actor: "mira", do: "look", target: { actor: "tobin" } },
    { at: after("lands", 0.9), actor: "tobin", do: "gesture", name: "wave", seconds: 0.9 },
    { at: after("lands", 2.2), actor: "tobin", do: "face", target: -Math.PI / 2 },

    // Arc beat.
    { at: after("lands", 1.4), actor: "june", id: "dont", do: "say", line: "Don't tell anyone.", emotion: "worried", intensity: -0.25 },
    { at: withCue("dont", 0.2), actor: "mira", do: "look", target: { actor: "june" } },
    { at: after("dont", 0.4), actor: "mira", id: "thirty", do: "say", line: "I'm only here for thirty days.", emotion: "neutral" },
    { at: after("thirty", 0.7), actor: "june", id: "gran", do: "say", line: "That's what your gran said.", emotion: "happy" },
    { at: after("gran", 0.8), actor: "june", id: "forty", do: "say", line: "Forty years ago.", emotion: "sad", intensity: -0.1 },
    { at: withCue("forty", 0.9), actor: "mira", do: "emote", emotion: "surprised" },

    // Cliffhanger: a stranger in a city suit, who already knows her name.
    { at: withCue("dont", 0.2), actor: "hollins", do: "walk", to: [4.9, -1.5], via: [[8.2, 1.9]], speed: 1.3, thenFace: { actor: "mira" } }, // between the Mayor (stopped down the lane) and the kid playing by the planters
    { at: after("forty", 0.9), actor: "hollins", id: "mustbe", do: "say", line: "You must be Mira.", emotion: "happy", intensity: -0.1 },
    { at: withCue("mustbe", 0.2), actor: "mira", do: "face", target: { actor: "hollins" } },
    { at: after("mustbe", 0.3), actor: "hollins", id: "julian", do: "say", line: "Julian Hollins. [beat] I hear you've got a cottage to sell.", emotion: "happy" },
    { at: after("julian", 0.1), actor: "mira", do: "emote", emotion: "worried" },
  ],
  // He takes the blame: the story turns.
  turn: withCue("took"),
  // The accusation, until Tobin "confesses": cut between faces.
  tension: [{ from: withCue("who"), to: after("took", 0) }],
  holds: [
    { from: after("eat", 0), to: withCue("took") }, // he turns, and understands
  ],
  cutToBlack: after("julian", 0.7), // half a second on her face, then black
  sfx: [
    { at: withCue("who", 0.3), sound: "heartbeat" }, // under the accusation
    { at: after("six", 1.3), sound: "whoosh" }, // into the reveal
    { at: after("nobody", 0.1), sound: "impact" }, // "Was there?"
    { at: after("julian", 0.7), sound: "sting" },
  ],
  shots: [
    // The clue, in plain sight. From the west, so June steps into frame behind it.
    { at: 0, type: "insert", target: "pie", from: -0.55, dist: 1.6, push: 0.3 },
    { at: withCue("taken", -0.3), type: "medium", actor: "june", elevation: -0.12, still: true }, // a touch low: June on the warpath
    { at: withCue("sill", 0.9), type: "wide", camera: "establishing", push: 0.12 },
    { at: withCue("judging", 0), type: "medium", actor: "mayor", dutch: 0.07, still: true }, // tilted: the Mayor's world is ending
    { at: withCue("iknow", 0), type: "two", actors: ["june", "mayor"], still: true },
    { at: withCue("who", 0.2), type: "close", actor: "june" },
    { at: withCue("t74", -1.1), type: "wide", camera: "well", still: true }, // at the well, working, his back to them
    // Fast now: the faces while he talks.
    { at: withCue("eat", -0.3), type: "close", actor: "june", still: true },
    { at: withCue("eat", 1.4), type: "close", actor: "mira", still: true },
    { at: after("eat", -0.2), type: "wide", camera: "well", still: true }, // he turns round
    { at: withCue("took", -0.9), type: "close", actor: "tobin" },
    { at: withCue("six", 0), type: "wide", camera: "establishing", dutch: -0.05, still: true },
    // June has her back to the bakery corner: no room behind her for an over-the-shoulder.
    { at: withCue("clean", -0.2), type: "two", actors: ["mira", "june"] },
    { at: withCue("butter", -0.3), type: "ots", over: "mira", toward: "june", still: true },
    { at: withCue("lands", -0.1), type: "close", actor: "june" },
    { at: withCue("lands", 1.0), type: "close", actor: "mira", still: true }, // as it lands, on her
    { at: after("lands", 0.2), type: "medium", actor: "tobin", elevation: 0.25, still: true }, // he heard; seen from above
    { at: withCue("dont", -0.1), type: "two", actors: ["june", "mira"], still: true },
    { at: withCue("thirty", -0.1), type: "close", actor: "mira", still: true },
    { at: withCue("gran", -0.1), type: "close", actor: "june" },
    { at: withCue("forty", 0.8), type: "close", actor: "mira" },
    { at: withCue("mustbe", -0.1), type: "ots", over: "mira", toward: "hollins", still: true }, // over her shoulder: who's this?
    { at: withCue("julian", -0.1), type: "close", actor: "hollins", still: true }, // the smile
    { at: after("julian", -0.3), type: "close", actor: "mira", still: true }, // and her face, held, then black
  ],
  music: [
    { at: 0.6, mood: "light" }, // the village, performing normal
    { at: withCue("who", 0), mood: "tension" }, // the accusation
    { at: after("eat", 0.3), mood: "none" }, // Tobin turns and understands: silence
    { at: withCue("dry", 0.4), mood: "light" }, // his joke lets everyone off the hook
    { at: withCue("clean", -0.6), mood: "none" }, // the turn plays in silence
    { at: withCue("lands", 0.2), mood: "tender" }, // and the music comes back for the line that lands
    { at: after("lands", 0.9), motif: "tobin" }, // across the square, he lifts a hand
    { at: withCue("mustbe", 0), mood: "tension" },
    { at: withCue("julian", 0.3), motif: "hollins" },
  ],
  endCard: "Part 4: The Offer",
  publish: {
    titles: ["Would you keep her secret?", "She said someone stole her pie. Nobody did.", "It's easier to be robbed than to be broke"],
    source: "Inspired by Cranford (Elizabeth Gaskell, 1853): a town too proud to admit it's poor.",
    pinned: "Would you have told the village June's secret? 🥧",
    hashtags: ["#Willowmere", "#cozy", "#shortstory", "#animation", "#Cranford", "#booktok"],
  },
});
