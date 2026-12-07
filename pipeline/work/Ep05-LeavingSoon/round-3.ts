import { after, episode, withCue } from "../../director/types";
import { bridge } from "../../world/locations/bridge";

export const draft = episode({
  id: "Ep05-LeavingSoon",
  title: "Leaving Soon",
  part: 5,
  location: bridge,
  time: "blue",
  cast: {
    mira: { start: "bridgeNear", heading: { actor: "rowan" } },
    rowan: { start: "nearBank", heading: { actor: "mira" }, carry: { item: "lantern", hand: "L" } },
    pip: { start: "road" },
    abel: { start: "window" },
  },
  cues: [
    // Hook: Rowan speaks over the lapping water in the first second
    { at: 0.3, actor: "rowan", id: "lastboat", do: "say", line: "Last boat's tied up for the night.", intensity: -0.1 },
    { at: withCue("lastboat", 0.1), actor: "mira", do: "look", target: { actor: "rowan" } },

    { at: after("lastboat", 0.3), actor: "mira", id: "worklate", do: "say", line: "You work late.", intensity: -0.1 },
    { at: withCue("worklate", 0.2), actor: "rowan", do: "look", target: { actor: "mira" } },

    { at: after("worklate", 0.4), actor: "rowan", id: "water", do: "say", line: "Water doesn't keep office hours. [beat] Besides. Only got a few days left of doing it.", emotion: "neutral" },

    { at: after("water", 0.4), actor: "mira", id: "leaving", do: "say", line: "You're leaving Willowmere?", emotion: "surprised", intensity: 0.1 },

    { at: after("leaving", 0.3), actor: "rowan", id: "cleanbreak", do: "say", line: "Ferry's going up for sale. I'm off down south right after the festival. Clean break.", emotion: "neutral" },

    // Pip skitters onto the humped bridge
    { at: withCue("cleanbreak", -0.5), actor: "pip", do: "walk", to: "nearEnd", speed: 1.4, thenFace: { actor: "rowan" } },

    { at: after("cleanbreak", 0.4), actor: "pip", id: "everyyear", do: "say", line: "He says that every year.", emotion: "happy", intensity: 0.2 },
    { at: withCue("everyyear", 0.1), actor: "mira", do: "look", target: { actor: "pip" } },
    { at: withCue("everyyear", 0.1), actor: "mira", do: "face", target: { actor: "pip" } },
    { at: withCue("everyyear", 0.2), actor: "rowan", do: "look", target: { actor: "pip" } },

    { at: after("everyyear", 0.2), actor: "mira", id: "doeshe", do: "say", line: "Does he?", emotion: "surprised", intensity: -0.1 },

    { at: after("doeshe", 0.25), actor: "pip", id: "autumn", do: "say", line: "Every single autumn. He tells June, he tells the Mayor, he tells anyone who'll listen.", emotion: "happy" },

    { at: after("autumn", 0.3), actor: "pip", id: "ticket", do: "say", line: "Ask him about the train ticket in his coat.", emotion: "suspicious", intensity: 0.2 },
    { at: withCue("ticket", 0.4), actor: "rowan", do: "look", target: null },
    { at: withCue("ticket", 0.6), actor: "rowan", do: "emote", emotion: "sad" },

    // Silence on the bridge; Abel visible at the upstairs window across the stream
    { at: after("ticket", 0.5), actor: "mira", do: "face", target: { actor: "rowan" } },
    { at: after("ticket", 0.5), actor: "mira", do: "look", target: { actor: "rowan" } },
    { at: after("ticket", 0.8), actor: "mira", id: "rowan", do: "say", line: "Rowan?", emotion: "worried", intensity: -0.2 },

    { at: after("rowan", 0.4), actor: "rowan", id: "bought", do: "say", line: "He bought it three years ago.", emotion: "sad", intensity: -0.1 },

    { at: after("bought", 0.35), actor: "rowan", id: "nineteen", do: "say", line: "My dad thinks it's nineteen-ninety-four. He asks when the last ferry comes in. Every single night at eight.", emotion: "sad", intensity: 0.1 },

    { at: withCue("nineteen", 1.2), actor: "mira", do: "look", target: "window" },
    { at: after("nineteen", 0.2), actor: "mira", do: "look", target: { actor: "rowan" } },

    { at: after("nineteen", 0.5), actor: "mira", id: "whytell", do: "say", line: "Why tell everyone you're going?", emotion: "worried", intensity: -0.1 },

    { at: after("whytell", 0.5), actor: "rowan", id: "justmylife", do: "say", line: "Because if I stop saying it... then this is just my life.", emotion: "sad", intensity: 0.2 },
    { at: withCue("justmylife", 0.5), actor: "mira", do: "emote", emotion: "sad" },

    // Abel waves gently across the millstream
    { at: after("justmylife", 0.4), actor: "abel", do: "gesture", name: "wave", seconds: 2.0 },

    { at: after("justmylife", 1.2), actor: "mira", id: "howlong", do: "say", line: "How long have you been staying for him?", emotion: "sad", intensity: 0.1 },
  ],
  turn: withCue("everyyear"),
  tension: [
    { from: withCue("ticket"), to: after("nineteen", 0) },
  ],
  holds: [
    { from: after("ticket", 0), to: withCue("rowan") },
    { from: after("justmylife", 0), to: withCue("howlong") },
  ],
  cutToBlack: after("howlong", 0.8),
  sfx: [
    { at: 0, sound: "whoosh" },
    { at: after("ticket", 0.2), sound: "impact" },
    { at: after("howlong", 0.8), sound: "sting" },
  ],
  shots: [
    { at: 0, type: "wide", camera: "establishing", still: true },
    { at: withCue("lastboat", 0), type: "medium", actor: "rowan", side: -0.4, still: true },
    { at: withCue("worklate", 0), type: "close", actor: "mira", side: 0.4, still: true },
    { at: withCue("water", 0), type: "medium", actor: "rowan", side: -0.4, still: true },
    { at: withCue("leaving", 0), type: "close", actor: "mira", side: 0.4, still: true },
    { at: withCue("cleanbreak", 0), type: "medium", actor: "rowan", side: -0.4, still: true },
    { at: withCue("everyyear", 0), type: "close", actor: "pip", still: true },
    { at: withCue("doeshe", 0), type: "close", actor: "mira", still: true },
    { at: withCue("autumn", 0), type: "medium", actor: "pip", still: true },

    // Tension sequence (fast cuts under 3s during accusation/realization)
    { at: withCue("ticket", 0), type: "close", actor: "pip", still: true },
    { at: withCue("ticket", 1.2), type: "close", actor: "rowan", still: true },
    { at: withCue("ticket", 2.4), type: "close", actor: "mira", still: true },

    { at: withCue("rowan", 0), type: "close", actor: "mira", still: true },
    { at: withCue("rowan", 1.2), type: "close", actor: "rowan", still: true },

    { at: withCue("bought", 0), type: "close", actor: "rowan", still: true },
    { at: withCue("bought", 1.2), type: "close", actor: "mira", still: true },

    { at: withCue("nineteen", 0), type: "wide", camera: "window", still: true },
    { at: withCue("nineteen", 1.5), type: "close", actor: "mira", still: true },
    { at: withCue("nineteen", 3.0), type: "close", actor: "rowan", still: true },
    { at: withCue("nineteen", 4.5), type: "two", actors: ["mira", "rowan"], still: true },
    { at: withCue("nineteen", 6.0), type: "close", actor: "rowan", still: true },
    { at: withCue("nineteen", 7.5), type: "close", actor: "mira", still: true },

    // Post-tension
    { at: after("nineteen", 0), type: "close", actor: "mira", side: 0.4, still: true },
    { at: withCue("whytell", 0), type: "two", actors: ["mira", "rowan"], still: true },
    { at: withCue("justmylife", 0), type: "close", actor: "rowan", push: 0.1 },
    { at: withCue("justmylife", 2.5), type: "close", actor: "mira", side: 0.4, still: true },
    { at: withCue("howlong", -0.2), type: "close", actor: "mira", side: 0.4, still: true },
    { at: after("howlong", 0.2), type: "wide", camera: "window", still: true },
  ],
  music: [
    { at: 0, mood: "light" },
    { at: withCue("everyyear", 0), mood: "tension" },
    { at: withCue("rowan", -0.3), mood: "none" },
    { at: withCue("justmylife", 0), mood: "tender" },
    { at: withCue("justmylife", 0.5), motif: "rowan" },
    { at: withCue("howlong", 0.2), mood: "tension" },
  ],
  endCard: "Part 6: Fine",
  publish: {
    titles: [
      "He says he's leaving after the festival.",
      "Because if I stop saying it... then this is just my life.",
      "How long have you been staying for him?",
    ],
    source: "Inspired by Persuasion (Jane Austen, 1817): duty over love.",
    pinned: "Would you have stayed? 🌊",
    hashtags: ["#Willowmere", "#cozy", "#shortstory", "#animation", "#Persuasion", "#JaneAusten", "#booktok"],
  },
});
