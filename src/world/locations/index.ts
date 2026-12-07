// Every location, by id (sets.tsx draws each one). Scripts import a location
// directly; this list is for tools that need all of them (the automated
// director's catalogue).

import { bridge } from "./bridge";
import { flat } from "./flat";
import { garden } from "./garden";
import { hill } from "./hill";
import { kitchen } from "./kitchen";
import { square } from "./square";
import { workshop } from "./workshop";
import type { Location } from "./types";

// What each place is, in the story (for writers who can't see the set).
export const LOCATIONS: { location: Location; module: string; about: string }[] = [
  { location: square, module: "square", about: "The village square: cobbles, the old well (with Tobin often working at it), June's bakery the Crumb & Kettle with its window sill, benches, a notice board, lamp posts. Villagers pass by in the background." },
  { location: garden, module: "garden", about: "Gran's cottage from its front garden: the earth path up to the front door, the FOR SALE sign, the fence, and Tobin's house and rose garden next door." },
  { location: kitchen, module: "kitchen", about: "Inside Gran's cottage: the kitchen with the kettle, cupboards covered in Gran's sticky notes, the stopped clock (9:40), stairs, a table under dust sheets." },
  { location: bridge, module: "bridge", about: "The willow bridge over the mill stream: a humped wooden footbridge where people say true things, willows trailing in the water, Rowan's ferry boat at its mooring, the old mill's wheel turning, a bench on the bank. Across the water, the Marsh house: Rowan's father watches the river from its upstairs window (mark: window)." },
  { location: workshop, module: "workshop", about: "Tobin's workshop: a narrow room whose walls are covered in clocks, all going, none agreeing; a grandfather clock in the corner; a long workbench under a lamp with an old clock open on it (Gran's, when he mends it); shelves of parts; a window onto his roses. A letter can lie on the bench (writing surface: letter)." },
  { location: hill, module: "hill", about: "Lantern Hill, above the village: an old oak on the crest hung with strings of paper lanterns, a bench, and the whole valley below (the village's lit windows, the church, the millpond). The festival ends up here. On dark nights sky lanterns drift up from the valley. The edge of the crest is for looking down at the village side by side (marks edgeWest, edgeEast)." },
  { location: flat, module: "flat", about: "Mira's small rented flat in the city, nine floors up: desk under a big rainy window, laptop, bed, kitchenette. The city towers outside (an aerial camera looks down on them)." },
];
