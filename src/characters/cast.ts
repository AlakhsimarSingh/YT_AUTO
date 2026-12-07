import type { CharacterLook } from "./types";

// The Willowmere cast. Silhouettes are kept distinct at phone size:
// bun + basket (Mira), bald tufts + cane (Tobin), knotted headscarf (June),
// wide hat + cloak + lantern (Rowan), small + big cap (Pip),
// round + tiny top hat + chain of office (Mayor).
// Every detail is there to say something about who they are (see docs/WORLD_BIBLE.md).

// Newcomer living in her late grandmother's cottage. Soft, cosy, a little
// unsure: hand-knit sweater, the red scarf she never takes off, a market basket.
export const mira: CharacterLook = {
  name: "Mira",
  build: { height: 1, width: 1, head: 1 },
  skin: "#f2c9a5",
  blush: "#ff8f8f",
  face: { lashes: true, freckles: "#b8704e" },
  hair: { style: "bun", color: "#8a3f24", accent: "#c8463d" },
  top: "#e0a23c",
  topStyle: "knit",
  bottom: { type: "skirt", color: "#4f7f80", trim: "#e9dcc0" },
  legs: "#5b4237",
  boots: { color: "#5a3a2a" },
  scarf: { color: "#c8463d", stripe: "#f1d9b0" },
  carry: { item: "basket", hand: "L" },
};

// Retired clockmaker and trickster. Everything is old and mended: patched
// coat, loupe still strapped to his head out of habit, a cane he mostly
// uses for pointing at people.
export const tobin: CharacterLook = {
  name: "Old Tobin",
  build: { height: 1.05, width: 1.1, head: 1, hunch: 0.12 },
  skin: "#e8b995",
  blush: "#f08a7a",
  face: { nose: "round", brows: "bushy", browColor: "#ecebe6" },
  hair: { style: "tufts", color: "#d9d4cc" },
  top: "#8a6a4a",
  bottom: { type: "trousers", color: "#4a4038" },
  boots: { color: "#3a2a20" },
  coat: { color: "#7a5a3c", buttons: "#c9a64a", patches: ["#5f7a5a", "#a0563c", "#6a6488"] },
  glasses: "#c9a64a",
  beard: "#e4e0d8",
  // A clockmaker's watch that doesn't go: stopped at 9:40, like Gran's clock.
  accessories: [
    { type: "loupe", band: "#4a3428" },
    { type: "wristwatch", strap: "#5a3a28", face: "#efe6d2", time: [9, 40] },
  ],
  carry: { item: "cane", hand: "L" },
};

// Baker at the Crumb & Kettle. Always mid-shift: sleeves rolled, flour on
// everything including her cheek, spoon in the apron pocket, scarf knotted
// up so her curls stay out of the dough.
export const june: CharacterLook = {
  name: "June Hale",
  build: { height: 1.02, width: 1.08, head: 1 },
  skin: "#c98d66",
  blush: "#ff8a8a",
  face: { lashes: true, smudge: "#fbf3e6" },
  hair: { style: "curls", color: "#2e1c14" },
  top: "#b85c6e",
  sleeves: "rolled",
  bottom: { type: "skirt", color: "#6b4a5e" },
  legs: "#4a3a3a",
  boots: { color: "#4a3028" },
  apron: { color: "#fbf3e6", trim: "#e5869e", spoon: true },
  dust: "#fffaf0",
  hat: { type: "headscarf", color: "#f08aa4", band: "#d9667f" },
  accessories: [{ type: "earrings", color: "#e2b84a" }],
};

// Quiet ferryman. Dressed for weather, not for people: a long waxed
// oilskin raincoat, collar turned up, hood down, rope-belted; waders,
// a fly tucked in his hat band, and the lantern he carries across the
// millpond at dusk.
export const rowan: CharacterLook = {
  name: "Rowan",
  build: { height: 1.12, width: 0.98, head: 0.96 },
  skin: "#eac3a0",
  blush: "#f39a8a",
  face: { stubble: "#3a2e26", brows: "normal" },
  hair: { style: "short", color: "#2e2a26" },
  top: "#cdbb98",
  bottom: { type: "trousers", color: "#3c4450" },
  boots: { color: "#2f3a30", tall: true },
  coat: { color: "#3f6e4a", long: true, collar: "high", toggles: "#e8d9b8", belt: "#6b4f34", hood: true, sheen: true },
  hat: { type: "wide", color: "#6e5a40", band: "#3a2e22", feather: "#d8573a" },
  carry: { item: "lantern", hand: "L" },
};

// Errand kid. Cap three sizes too big (a hand-me-down), knees scraped from
// shortcuts, messenger bag with somebody's letter sticking out.
export const pip: CharacterLook = {
  name: "Pip",
  build: { height: 0.78, width: 0.85, head: 0.95 },
  skin: "#f5d0ae",
  blush: "#ff8f8f",
  face: { freckles: "#c27a4e" },
  hair: { style: "messy", color: "#c98a3c" },
  top: "#4f78b8",
  topStyle: "shirt",
  collar: "#f6efe0",
  bottom: { type: "shorts", color: "#7a5a3c" },
  socks: "#e9dcc0",
  scrapedKnees: true,
  boots: { color: "#5a3a2a" },
  hat: { type: "cap", color: "#d6533f", band: "#b8432f", size: 1.14 },
  accessories: [
    { type: "suspenders", color: "#3a5a8a" },
    { type: "satchel", color: "#9a6a3c", strap: "#6b4428", letter: true },
  ],
};

// Fussy, kind, overwhelmed. Dressed for an occasion every day: chain of
// office, waistcoat straining over the belly, pocket watch (always checking
// it), a too-small top hat, and the festival checklist he never puts down.
export const mayor: CharacterLook = {
  name: "Mayor Bramble",
  build: { height: 1.0, width: 1.18, head: 1.02, belly: 0.75 },
  skin: "#f0c4a2",
  blush: "#ff8a8a",
  face: { nose: "round", sideburns: "#a19e98", browColor: "#8c8a86" },
  hair: { style: "ring", color: "#a19e98" },
  top: "#f3ead8",
  topStyle: "shirt",
  bottom: { type: "trousers", color: "#3e3a4a" },
  boots: { color: "#2a2228" },
  waistcoat: "#7b3b5a",
  moustache: { color: "#8c8a86", curled: true },
  hat: { type: "tophat", color: "#2e2a30", band: "#7b3b5a", size: 0.78 },
  accessories: [
    { type: "bowtie", color: "#2e2a30" },
    { type: "chainOfOffice", color: "#e2b84a" },
    { type: "watchChain", color: "#e2b84a" },
  ],
  carry: { item: "clipboard", hand: "L" },
};

// From Hollins Developments, down from the city. Everything new and
// pressed: navy waistcoat over a crisp white shirt, a burgundy tie, hair that
// doesn't move, a good watch that keeps perfect time. Warm smile, and he
// already knows your name.
export const hollins: CharacterLook = {
  name: "Julian Hollins",
  build: { height: 1.14, width: 0.92, head: 0.95 },
  skin: "#efcdb0",
  blush: "#f0a090",
  face: { brows: "normal", browColor: "#2e2620" },
  hair: { style: "short", color: "#2e2620" },
  top: "#f4f4f6",
  topStyle: "shirt",
  collar: "#ffffff",
  bottom: { type: "trousers", color: "#262c3a" },
  boots: { color: "#141416" },
  waistcoat: "#2c3956",
  accessories: [
    { type: "tie", color: "#8a2a3a" },
    { type: "wristwatch", strap: "#c9a64a", face: "#1e2230", time: [10, 10] },
  ],
};

// Rowan's father, the old ferryman. Dementia has taken the last few years
// but not the river: he still watches the water from the upstairs window.
// Dressed by his son: a cardigan buttoned one hole off, a clean shirt, a flat
// cap he won't go without, slippers. Rowan's colouring, gone white.
export const abel: CharacterLook = {
  name: "Abel Marsh",
  build: { height: 1.06, width: 0.95, head: 0.97, hunch: 0.2 },
  skin: "#e9c0a0",
  blush: "#ef9a8c",
  face: { stubble: "#d8d4cc", brows: "bushy", browColor: "#e6e2da", nose: "round" },
  hair: { style: "ring", color: "#e6e2da" },
  top: "#8b9476",
  topStyle: "knit",
  collar: "#efe9dc",
  bottom: { type: "trousers", color: "#5a5048" },
  boots: { color: "#7a5a44" },
  hat: { type: "cap", color: "#5e6a72", band: "#4a545c", size: 0.9 },
  glasses: "#8a7a64",
};

export const cast = { mira, tobin, june, rowan, pip, mayor, hollins, abel };
export type CastId = keyof typeof cast;
