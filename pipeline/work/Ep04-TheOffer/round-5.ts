import { after, episode, withCue } from "../../director/types";
import { square } from "../../world/locations/square";

export const draft = episode({
  id: "Ep04-TheOffer",
  title: "The Offer",
  part: 4,
  location: square,
  time: "golden",
  cast: {
    mira: { start: "center", heading: 0.8 },
    hollins: { start: [2.1, 0.9], heading: -2.3 },
    mayor: { start: "southEdge", carry: { item: "clipboard", hand: "R" } },
    tobin: { start: "wellSide", carry: { item: "mallet", hand: "R" } },
  },
  cues: [
    // Tobin works quietly at the well in the background
    { at: 0.1, actor: "tobin", do: "gesture", name: "hammer", seconds: 12.0 },

    // Hook: Hollins makes the offer in the first second
    { at: 0.2, actor: "hollins", id: "double", do: "say", line: "Double your asking price. Cash.", emotion: "happy", intensity: 0.2 },
    { at: after("double", 0.3), actor: "hollins", id: "nosurvey", do: "say", line: "No survey, no delays. Just sign here, and the money is in your account by Friday.", emotion: "happy" },

    { at: withCue("nosurvey", 0.4), actor: "mira", do: "emote", emotion: "surprised" },
    { at: after("nosurvey", 0.35), actor: "mira", id: "clears", do: "say", line: "Double? [beat] That clears all of it.", emotion: "surprised", intensity: -0.1 },

    { at: after("clears", 0.3), actor: "hollins", id: "back", do: "say", line: "You could be back in your city flat before the weekend.", emotion: "happy", intensity: 0.15 },

    { at: withCue("back", 0.4), actor: "mira", do: "emote", emotion: "suspicious" },
    { at: after("back", 0.35), actor: "mira", id: "catch", do: "say", line: "What's the catch, Mr Hollins?", emotion: "suspicious" },

    // Mayor Bramble hurries up from the lane
    { at: withCue("back", 0.0), actor: "mayor", do: "walk", to: [2.8, 1.8], speed: 1.2, thenFace: { actor: "hollins" } },
    { at: after("catch", 0.8), actor: "mayor", id: "evening", do: "say", line: "Evening, Julian. [beat] Is everything... on track?", emotion: "worried", intensity: 0.2 },

    { at: withCue("evening", 0.3), actor: "hollins", do: "face", target: { actor: "mayor" } },
    { at: after("evening", 0.25), actor: "hollins", id: "smooth", do: "say", line: "Smooth as silk, Mayor. We were just talking numbers.", emotion: "happy" },

    // Turn: Mira notices the blue letterhead on the Mayor's clipboard matches Hollins' offer
    { at: withCue("smooth", 0.4), actor: "mira", do: "look", target: { actor: "mayor" } },
    { at: after("smooth", 0.7), actor: "mira", id: "letterhead", do: "say", line: "That's the same letterhead, Mayor.", emotion: "suspicious", intensity: 0.1 },

    { at: withCue("letterhead", 0.3), actor: "mayor", do: "look", target: { actor: "mira" } },
    { at: after("letterhead", 0.3), actor: "mayor", id: "getthese", do: "say", line: "We get these all the time, Mira.", emotion: "worried", intensity: -0.2 },

    { at: after("getthese", 0.35), actor: "mira", id: "invited", do: "say", line: "He didn't just find my listing on the internet. [beat] You invited him here.", emotion: "angry", intensity: 0.1 },

    // Bramble looks down in guilty silence
    { at: after("invited", 0.3), actor: "mayor", do: "look", target: null },
    { at: after("invited", 0.4), actor: "mayor", do: "emote", emotion: "sad" },

    // The line that lands
    { at: after("invited", 1.4), actor: "mira", id: "lands", do: "say", line: "I came here to sell a house. [beat] Not a village.", emotion: "sad", intensity: 0.2 },

    // Hollins pushes back gently
    { at: withCue("lands", 0.5), actor: "hollins", do: "face", target: { actor: "mira" } },
    { at: after("lands", 0.7), actor: "hollins", id: "clean", do: "say", line: "It's a clean offer, Mira. No pressure at all.", emotion: "happy", intensity: -0.1 },
    { at: after("clean", 0.3), actor: "hollins", id: "signed", do: "say", line: "But if this money solves your life... why haven't you signed yet?", emotion: "neutral", intensity: 0.2 },

    // Cliffhanger: Tobin turns around from the well
    { at: withCue("signed", 0.2), actor: "tobin", do: "face", target: { actor: "mayor" } },
    { at: after("signed", 1.1), actor: "tobin", id: "clipboard", do: "say", line: "What else is on that clipboard, Bramble?", emotion: "suspicious", intensity: 0.3 },
  ],
  turn: withCue("letterhead"),
  tension: [
    { from: withCue("letterhead"), to: after("invited", 0) },
  ],
  holds: [
    { from: after("invited", 0), to: withCue("lands") },
    { from: after("lands", 0), to: withCue("clean") },
  ],
  cutToBlack: after("clipboard", 0.7),
  sfx: [
    { at: withCue("letterhead", 0.1), sound: "impact" },
    { at: withCue("invited", 0.2), sound: "heartbeat" },
    { at: after("lands", 0.1), sound: "whoosh" },
    { at: after("clipboard", 0.7), sound: "sting" },
  ],
  shots: [
    { at: 0, type: "wide", camera: "establishing", push: 0.15 },
    { at: withCue("double", 0), type: "two", actors: ["hollins", "mira"], still: true },
    { at: withCue("nosurvey", 0.2), type: "close", actor: "hollins" },
    { at: withCue("clears", -0.1), type: "close", actor: "mira", still: true },
    { at: withCue("back", 0), type: "ots", over: "hollins", toward: "mira", still: true },
    { at: withCue("catch", -0.1), type: "close", actor: "mira" },
    { at: withCue("evening", -0.3), type: "wide", camera: "lowSouth", still: true },
    { at: withCue("smooth", 0), type: "two", actors: ["hollins", "mayor"], still: true },
    // Fast cuts during tension stretch (all under 2.5s duration)
    { at: withCue("letterhead", 0), type: "close", actor: "mira", still: true },
    { at: withCue("letterhead", 1.5), type: "close", actor: "mayor", still: true },
    { at: withCue("getthese", 0), type: "medium", actor: "mayor", dutch: 0.05, still: true },
    { at: withCue("getthese", 1.2), type: "close", actor: "mira", still: true },
    { at: withCue("getthese", 2.2), type: "ots", over: "mira", toward: "mayor", still: true },
    { at: withCue("invited", 0), type: "close", actor: "mira", still: true },
    { at: withCue("invited", 1.5), type: "close", actor: "mayor", dutch: 0.07, still: true },
    { at: withCue("invited", 3.0), type: "two", actors: ["mira", "mayor"], still: true },
    { at: withCue("invited", 4.5), type: "close", actor: "mira", still: true },
    { at: after("invited", 0), type: "medium", actor: "mayor", elevation: 0.25, still: true },
    { at: withCue("lands", -0.2), type: "close", actor: "mira", push: 0.1 },
    { at: withCue("clean", -0.1), type: "medium", actor: "hollins", still: true },
    { at: withCue("signed", 0), type: "ots", over: "hollins", toward: "mira", still: true },
    { at: withCue("clipboard", -0.8), type: "wide", camera: "well", still: true },
    { at: withCue("clipboard", 0.1), type: "close", actor: "tobin", still: true },
  ],
  music: [
    { at: 0, mood: "light" },
    { at: withCue("evening", 0), mood: "tension" },
    { at: withCue("letterhead", 0), mood: "none" },
    { at: withCue("lands", 0.2), mood: "tender" },
    { at: withCue("lands", 0.8), motif: "mira" },
    { at: withCue("signed", 0), mood: "tension" },
    { at: withCue("clipboard", 0.2), motif: "tobin" },
  ],
  endCard: "Part 5: Leaving Soon",
  publish: {
    titles: ["Double asking price. Cash.", "I came here to sell a house. Not a village.", "What's on the Mayor's clipboard?"],
    source: "Inspired by Cranford (Elizabeth Gaskell, 1853): the outsider and the village rules.",
    pinned: "Would you take double cash if it meant changing the whole town? 🏡",
    hashtags: ["#Willowmere", "#cozy", "#shortstory", "#animation", "#Cranford", "#booktok"],
  },
});
