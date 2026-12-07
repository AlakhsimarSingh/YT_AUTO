// Everything an episode script can use, written out for the automated
// director. Generated from the code itself, so it can never drift from
// what the renderer actually supports.

import { offscreenNames } from "../src/audio/voices";
import { SFX_SECONDS } from "../src/audio/sounds";
import { CARRY_SPHERES } from "../src/characters/body";
import { cast } from "../src/characters/cast";
import { emotions } from "../src/characters/expressions";
import { GESTURES } from "../src/characters/gestures";
import { palettes } from "../src/lib/palette";
import { ambienceFile } from "../src/audio/sounds";
import { LOCATIONS } from "../src/world/locations";

// Who they are (the bible's short version). New cast members must be added here too.
export const CAST_NOTES: Record<keyof typeof cast, string> = {
  mira: "Mira Lane, 29, the lead. Burned out of a city job, came to sell her late Gran's cottage in 30 days. Polite, guarded. American.",
  tobin: "Old Tobin, 74, retired clockmaker next door. Prickly, dry, funny. Was Gran's great love (a secret). Carries a cane.",
  june: "June Hale, 41, runs the Crumb & Kettle bakery. Warm, the village gossip, secretly broke.",
  rowan: "Rowan Marsh, 32, the quiet ferryman. Always 'leaving after the festival'. Carries a lantern.",
  pip: "Pip, 11, runs errands for everyone. Blunt, cheeky, says what adults won't.",
  mayor: "Mayor Bramble, 58, fussy, kind, overwhelmed by the festival. Carries a clipboard.",
  hollins: "Julian Hollins, 38, from Hollins Developments in the city. Charming, unhurried, quietly buying up the village. The antagonist.",
  abel: "Abel Marsh, 71, Rowan's father, the old ferryman. Has dementia: drifts, repeats himself, sometimes thinks it's thirty years ago. Gentle. Watches the river from his upstairs window. Seen rarely.",
};

const SFX_NOTES: Record<keyof typeof SFX_SECONDS, string> = {
  thunk: "a mallet knock (added automatically for the hammer gesture)",
  buzz: "a phone vibrating",
  whistle: "a kettle coming to the boil (good last beat)",
  bus: "a country bus pulling away",
  whoosh: "air rushing into a reveal",
  impact: "a low hit as a reveal lands",
  sting: "the cliffhanger chord (last beat)",
  heartbeat: "8 s heartbeat, under a confrontation",
};

const n = (v: number) => (Math.round(v * 100) / 100).toString();

export const catalog = () => {
  const out: string[] = [];
  out.push("# What you can use (generated from the code; nothing else exists)");
  out.push("\n## Locations (import each from \"../../world/locations/<module>\")");
  for (const { location: l, module, about } of LOCATIONS) {
    out.push(`\n### ${l.id} (import { ${l.id} } from "../../world/locations/${module}")`);
    out.push(about);
    out.push(`Floor: ${l.floor ?? "cobbles"}.`);
    out.push(
      "Marks (name: [x, z], heading in radians, 0 = facing +z): " +
        Object.entries(l.marks)
          .map(([k, m]) => `${k} [${n(m.at[0])}, ${n(m.at[1])}]${m.heading !== undefined ? ` h=${n(m.heading)}` : ""}`)
          .join("; "),
    );
    out.push(`Wide cameras: ${Object.keys(l.cameras).join(", ")}.`);
    if (l.surfaces?.length) out.push(`Writing surfaces (for \`writing: [{ on: ... }]\`): ${l.surfaces.join(", ")}.`);
  }
  out.push("\n## Cast (actor ids)");
  for (const [id, note] of Object.entries(CAST_NOTES)) out.push(`- ${id}: ${note}`);
  out.push(`\nOff-screen voices (for \`do: "hear"\`, heard through a phone): ${Object.keys(offscreenNames).join(", ")}.`);
  out.push(`\n## Emotions\n${Object.keys(emotions).join(", ")}`);
  out.push("\n## Gestures");
  for (const [g, what] of Object.entries(GESTURES)) out.push(`- ${g}: ${what}`);
  out.push(`\n## Carry items\n${Object.keys(CARRY_SPHERES).join(", ")}`);
  out.push("\n## Sound effects (sfx)");
  for (const [s, what] of Object.entries(SFX_NOTES)) out.push(`- ${s}: ${what}`);
  out.push(`\n## Music moods\nlight, tension, tender, none (silence). Motifs: { motif: <actor id> }.`);
  out.push(`\n## Time of day\n${Object.keys(palettes).join(", ")}`);
  out.push(`\n## Ambience overrides\n${Object.keys(ambienceFile).join(", ")}`);
  return out.join("\n");
};

// What a writer needs (not the director's coordinates): the sets, who
// exists, the voices, the props. The Showrunner and Writer only use these.
export const LOCATION_IDS = LOCATIONS.map((l) => l.location.id);
export const OFFSCREEN = Object.keys(offscreenNames);
export const storyCatalog = () =>
  [
    "# What Willowmere has (nothing else exists yet)",
    "",
    "## Sets (use these ids in a screenplay's **Sets:** line)",
    ...LOCATIONS.map(({ location: l, about }) => `- ${l.id}: ${about}`),
    "",
    "## Cast",
    ...Object.entries(CAST_NOTES).map(([id, note]) => `- ${id}: ${note}`),
    "",
    `Heard only through a phone (never seen): ${OFFSCREEN.join(", ")}.`,
    `Things people can carry: ${Object.keys(CARRY_SPHERES).join(", ")}. What they can do: ${Object.keys(GESTURES).join(", ")}.`,
    `Time of day: ${Object.keys(palettes).join(", ")}. Words can be written on: notes, a phone screen, a pad, a letter (where the set has a writing surface).`,
    "",
    "Anything else (a new place, a new person on screen, a new voice) has to be built first, by hand. Don't write it in: if a beat truly can't work without it, say so on a **Needs building:** line.",
  ].join("\n");

// Who a screenplay's speaker name means: "JULIAN HOLLINS" -> hollins,
// "MAYOR BRAMBLE" -> mayor, "OLD TOBIN" -> tobin. null if nobody we have.
export const speakerId = (name: string): string | null => {
  // "ROWAN'S DAD" is somebody else, not Rowan.
  if (/['’]S\b/i.test(name)) return null;
  const words = name.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean);
  for (const [id, note] of Object.entries(CAST_NOTES)) {
    const names = note.split(",")[0].toLowerCase().split(/\s+/);
    if (words.some((w) => w === id || (names.includes(w) && !["old", "the"].includes(w)))) return id;
  }
  for (const o of OFFSCREEN) if (words.includes(o)) return o;
  return null;
};

if (process.argv[1]?.endsWith("catalog.ts")) console.log(catalog());
