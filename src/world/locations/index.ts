// Every location, by id (sets.tsx draws each one). Scripts import a location
// directly; this list is for tools that need all of them (the automated
// director's catalogue).

import { flat } from "./flat";
import { garden } from "./garden";
import { kitchen } from "./kitchen";
import { square } from "./square";
import type { Location } from "./types";

// What each place is, in the story (for writers who can't see the set).
export const LOCATIONS: { location: Location; module: string; about: string }[] = [
  { location: square, module: "square", about: "The village square: cobbles, the old well (with Tobin often working at it), June's bakery the Crumb & Kettle with its window sill, benches, a notice board, lamp posts. Villagers pass by in the background." },
  { location: garden, module: "garden", about: "Gran's cottage from its front garden: the earth path up to the front door, the FOR SALE sign, the fence, and Tobin's house and rose garden next door." },
  { location: kitchen, module: "kitchen", about: "Inside Gran's cottage: the kitchen with the kettle, cupboards covered in Gran's sticky notes, the stopped clock (9:40), stairs, a table under dust sheets." },
  { location: flat, module: "flat", about: "Mira's small rented flat in the city, nine floors up: desk under a big rainy window, laptop, bed, kitchenette. The city towers outside (an aerial camera looks down on them)." },
];
