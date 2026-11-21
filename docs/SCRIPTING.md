# Writing a Willowmere episode

An episode is one TypeScript file in `src/episodes/`. You write **what happens**. The director works out the movement, the camera framing, the subtitles and the score, frame by frame.

See `src/episodes/ep03-stolen.ts` for a complete example. Read `docs/WORLD_BIBLE.md` first: every episode needs a situation, a turn, a line that lands and an arc beat.

## 1. Set up the episode

```ts
export const ep03 = episode({
  id: "Ep03-Crumbs",          // the composition name
  title: "Crumbs",
  part: 3,
  location: square,           // one of src/world/locations
  seconds: 30,
  cast: {
    mira: { start: "southEdge" },                    // a named spot...
    pip:  { start: [2, 1], heading: { actor: "mira" } }, // ...or [x, z], facing someone
  },
  cues: [ /* who does what, when */ ],
  shots: [ /* which camera is live, when */ ],
  endCard: "To be continued…",
});
```

Then add it to the list in `src/episodes/index.ts`. That's the only registration step: it gets a composition and full QA automatically.

## 2. Cues: what the actors do

Every cue has `at` and `actor`. `at` is either seconds from the start, or relative to another cue you've given an `id`:

```ts
{ at: 3.5, actor: "june", id: "taken", do: "say", line: "Someone's taken it." },
{ at: after("taken", 0.3), actor: "june", do: "say", line: "Off my own sill." },   // 0.3s after that line ends
{ at: withCue("taken", 0.5), actor: "mayor", do: "look", target: { actor: "june" } }, // 0.5s after it starts
```

**Write lines people understand the first time.** Nobody can rewind a Short to work out who's who.

- In the first few lines, say where we are, who's talking to whom, and what they want: "Yeah, I'm at my gran's cottage now. The sign's going in."
- On a one-sided phone call, have her repeat what she's answering: "How long to sell? [pause] A month? [pause] Good."
- Use names and relationships early ("Are you Ellen's granddaughter?", "Hello to you too, Tobin.").
- Write full sentences, not fragments. Two-word lines ("A month. Tops.") come out flat and clipped from the voice model, and the silence between them sounds like a glitch.
- Longer is fine. If a story needs more time, give it more episodes rather than squeezing it.

**Time dialogue with `after`.** Voice lines change length whenever you edit them, and relative timing keeps the rhythm. Each line also stays up long enough to read. Shots and music cues can use `after` and `withCue` too.

| Cue | Example | Notes |
|---|---|---|
| walk | `{ do: "walk", to: "well", speed: 1.1, thenFace: { actor: "june" } }` | Routes around obstacles by itself. `via: [...]` forces waypoints |
| face | `{ do: "face", target: "bakeryDoor" }` | Turns the whole body, smoothly |
| look | `{ do: "look", target: { actor: "tobin" } }` | Turns the head only. `null` looks ahead again |
| emote | `{ do: "emote", emotion: "worried" }` | happy, joyful, sad, angry, surprised, worried, suspicious, shy, neutral |
| gesture | `{ do: "gesture", name: "wave", seconds: 2 }` | wave, point, handsOnHips, shrug, handToChest, think, cheer, hammer (thunks automatically), water, readPhone (holding a phone low to read it; the head drops to look), write (a hand on the table, writing) |
| carry | `{ do: "carry", item: "mallet", hand: "R" }` | Pick something up, or put it down (`item: null`). Items: cane, basket, clipboard, lantern, mallet, wateringCan, suitcase, phone. A cast entry can start with `carry` |
| phone | `{ do: "phone", on: true }` | On a call: phone wedged between ear and shoulder. To *read* a phone, `carry` "phone" and gesture `readPhone` |
| sit / stand | `{ do: "sit", seat: 0 }` | Sit where you are (seat height in m; 0 = the floor). Not while walking |
| say | `{ do: "say", line: "It's GONE!", emotion: "angry", intensity: 0.3 }` | Voice, lip sync and a subtitle. The emotion shapes the delivery; `intensity` (about -0.3 to 0.6) pushes it further or pulls it back; `take: 1` asks for a different take |
| hear | `{ actor: "mira", do: "hear", voice: "gran", line: "It's me again." }` | Someone off screen, heard through the actor's phone (a voicemail). Their own voice, filtered like a phone speaker, with their own subtitle. Off-screen voices are listed in `src/audio/voices.ts` |

## 3. Shots: the camera

Each shot runs until the next one starts.

| Shot | Example | Use it for |
|---|---|---|
| wide | `{ at: 0, type: "wide", camera: "establishing" }` | Opening and closing a location |
| insert | `{ at: 0, type: "insert", target: "pie" }` | Close on an object, e.g. the hook. `target: { actor: "mira" }` is close on what she's holding: her phone's screen, from above, levelled so the words read straight |
| medium | `{ at: 3, type: "medium", actor: "june", side: -1.4 }` | One character, head to toe. `side` swings the camera around them |
| close | `{ at: 8, type: "close", actor: "june" }` | Reactions, punchlines |

In a small room, give a medium or close `dist` (e.g. `dist: 1.3`): the camera comes nearer and the lens widens to keep the same framing.
| two | `{ at: 12, type: "two", actors: ["mayor", "june"] }` | A conversation. The **first** actor faces the lens, so list the speaker first |
| ots | `{ at: 16, type: "ots", over: "mayor", toward: "june" }` | Over the shoulder, toward whoever is talking |

The camera follows the actors, so changing the blocking never breaks the framing.

**Make it cinematic.** Most shots creep in slowly by default (`push`). Don't let every shot do that. Any shot also takes:

| Option | Example | Effect |
|---|---|---|
| `still: true` | `{ type: "close", actor: "mira", still: true }` | Locked off on a tripod: no push, no handheld sway. At least a third of every scene's shots must be still |
| `elevation` | `elevation: -0.15` (low) / `0.35` (high) | Below or above the subject, in radians. Low makes someone imposing, high makes them small. On an insert, `1.2` is nearly top-down |
| `dutch` | `dutch: 0.07` | Tilts the frame, for panic or unease. Use sparingly |
| `follow` (wide only) | `{ type: "wide", camera: "establishing", follow: "pip", still: true }` | The camera stays put and pans to keep someone in frame |

Vary the angle too. For an insert, `from` swings the camera around the object (`0` is straight on). For a single, `side` does the same around the actor, relative to where they're looking. A profile is about `side: 1.2`.

## 4. Music

```ts
music: [
  { at: 0.6, mood: "light" },                  // playful: the village performing normal
  { at: withCue("who", 0), mood: "tension" },  // an accusation, a secret
  { at: withCue("clean", -0.6), mood: "none" },// silence: let the turn land
  { at: withCue("lands", 0.2), mood: "tender" },// the line that lands
],
```

The score is composed in code for each episode from these cues, and it ducks automatically under dialogue. Add `{ at: ..., motif: "tobin" }` to play a character's few-note theme at their big moment. Every episode ends on the Willowmere theme under the end card.

## Keep them watching

Shorts are swiped away in a second. These are checked before every render (`tests/retention.test.ts`):

- **Hook:** something is heard in the first second, a line or a sound (Ep 0 opens on Gran's voice over the city).
- **No dead air:** never more than 1.5 s with nothing heard, unless the script says the silence is meant: `holds: [{ from: ..., to: ... }]` (reading a letter, a look, a slow sit-down).
- **The turn by the middle:** mark it with `turn: withCue("took")` in the scene where it happens.
- **Fast cuts under pressure:** `tension: [{ from: ..., to: ... }]` marks a confrontation; no shot inside it may run past 3 s. Cut between faces.
- **A hard last beat:** the final scene ends on a sting (or the kettle whistle) or `cutToBlack: after("julian", 0.7)`. The end card then plays over black.

The tools for it:
- **Reaction shots:** cut to the listener's face as the line lands (`withCue("lands", 1.0)` on the person hearing it).
- **Sound:** `sfx` takes `whoosh` (into a reveal), `impact` (a low hit as it lands), `heartbeat` (8 s, under a confrontation) and `sting` (the cliffhanger chord), all made in code.
- **Footsteps follow the floor:** each location sets `floor: "cobbles" | "path" | "wood" | "carpet"`, and the cast's steps are made for it (`scripts/footsteps.ts`). Footsteps are shaped noise, never a tone: a ringing pitch reads as wood knocking on wood. `tests/sound.test.ts` measures every step for pitch and ring, and fails on the old knock.
- **Silence before the line that lands:** a `mood: "none"` music cue just before it, then the music back in on it.

## Several places in one episode

Write each place as a `scene({...})` (location, time of day, cast, cues, shots, music), and the episode as `{ id, title, part, scenes: [city, village] }`. Each scene's times start at 0, and each scene is checked on its own. See `src/episodes/ep00-unplayed.ts`.

- `sfx: [{ at: ..., sound: "buzz" | "whistle" | "thunk" }]` for sound effects.
- `writing: [{ at: ..., on: ..., ... }]` puts story text **in the world**, never as a graphic over the picture: on the phone in an actor's hand (`on: "mira"`, who must be carrying "phone") or on a set prop that can show writing (the location's `surfaces`, e.g. the flat's `"phone"` on the desk, `"pad"`, `"letter"`). Use one of:
  - `message: { from, body, time? }` for a text arriving (lock screen)
  - `voicemail: { from, items: [...], playing? }` for the voicemail list; `playing: 0` shows that one playing, with a progress bar
  - `letter: { head, body }` for a letter
  - `note: "..."` for a sticky note, written word by word over its time; it stays on the page afterwards

  It shows for `seconds`, or `until` a moment (`until: after("gran1", 0)`: a voicemail playing exactly as long as the voice), or to the end of the scene. Then **film it**: an insert on the phone or the prop. The QA checks that every piece of writing is on camera long enough to read (a second plus a quarter of a second a word) and ends inside its scene.
- `hide: [{ at: ..., prop: "phone" }]` takes a prop off the set (she picked it up). The set decides which props can be hidden.
- In `cast`, `seat: 0.45` starts someone already sitting, and `carry: null` empties hands that normally hold something (Mira's basket).
- `ambience: "cityRain"` swaps the background sound. Otherwise it follows the time of day.

## Look, hook, loop, posting

- `time: "golden" | "blue" | "night" | "rain" | "dawn" | "cityNight"` sets the light, sky, weather and ambience (golden = warmth and pretending, blue = honesty, night = revelations, rain = conflict, dawn = arrivals). `npx remotion still LookBook out/lookbook.png` previews them.
- **Hook:** have someone speak in the first second, even off screen.
- **Loop:** end on the same framing the episode opens with (see the last shot in Ep 2), so a rewatch flows straight in.
- `publish: { titles, source, pinned, hashtags }`, then `npm run publish-kit`. See `docs/DISTRIBUTION.md`.
- Captions, mouth shapes and listeners turning to whoever is speaking are automatic.

## 5. What gets checked before every render

`npm run check` runs automatically before any render and refuses to render if any of these fail:

- **Script errors:** an unknown spot or actor, two lines at once from one actor, overlapping gestures, turning while walking, writing on a phone nobody is holding or on a prop that can't show writing.
- **Motion:** no speed jumps, teleports or snap turns.
- **Overlap:** nobody walks into props or other actors, and feet stay on the ground.
- **Camera:** the camera is never inside a building, a prop, an actor or the ground, and the subject is never hidden behind scenery. Shots that don't pin an angle pick a clear one themselves.
- **Framing:** a close or medium shot of someone talking shows their face, not the back of their head. At least a third of each scene's shots are still, with no more than three pushes in a row. No shot runs past 9 seconds.
- **Voices:** every line has a generated voice that says its words (speech recognition; spelling like "any more"/"anymore" isn't a mistake). A `[beat]` or `[pause]` is cut into a real gap between the two words, never inside a word; if the take runs those words together, the pause is left out, and the finished clip is listened to again to make sure no word was split.
- **Writing:** every message, letter and note is on camera long enough to read, and fits inside its scene.
- **Subtitles:** one at a time, at a readable speed.

The failure message names the frame and what went wrong, e.g. `frame 129: june is 0.00 inside bakery step`.

## Review every frame

`npm run review -- Ep01-ThirtyDays` renders contact sheets into `out/review/`. They sample the start, middle and end of every shot, labelled with the time, shot type and line. Look at every sheet before posting: the tests catch geometry; the sheets catch everything else.

## Render

```
npm run voices          # new or changed lines: Chatterbox (local GPU), checked by speech recognition, bad takes redone
npm run audio           # ambience, footsteps and each episode's score
npm run render:ep02     # voices + audio + checks + render
npm run studio          # scrub the episode interactively (run voices + audio first)
npx tsx scripts/inspect-shots.ts Ep03-Stolen   # line timings, and any hidden-subject frames
```

Voice casting is in `src/audio/voices.ts`. Mira's accent is American because she's the outsider; the villagers are British.
