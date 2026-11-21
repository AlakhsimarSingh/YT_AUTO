// Background villagers: unique, unnamed people generated from a seed. Muted
// colours and simpler outfits than the main cast, so the eye still goes to
// the people the story is about.

import { mulberry32 } from "../lib/math";
import type { CharacterLook, HairStyle } from "./types";

const SKINS = ["#f4d2b4", "#eac3a0", "#d9a57f", "#c98d66", "#a8704c", "#8a5a3c", "#f0c8a8"];
const HAIR = ["#2e2a26", "#5a3a24", "#8a5a34", "#c9a066", "#9a9690", "#3a2418", "#b8673a", "#e0dcd4"];
const TOPS = ["#8a9a7a", "#a87c5a", "#6f7f96", "#b89a6a", "#9a6b6b", "#7a8a8a", "#c2a88a", "#6b7a5a"];
const BOTTOMS = ["#4a4a50", "#5a4a3a", "#3c4450", "#6b5a4a", "#4f5f50"];
const BOOTS = ["#3a2a20", "#4a3028", "#2f2620"];

export type VillagerKind = "adult" | "elder" | "kid";

export const villager = (seed: number, kind: VillagerKind = "adult"): CharacterLook => {
  const r = mulberry32(seed * 7919 + 17);
  const pick = <T>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const kid = kind === "kid";
  const elder = kind === "elder";
  const skirt = r() < 0.45;
  const styles: HairStyle[] = elder ? ["ring", "short", "bun"] : kid ? ["messy", "short"] : ["short", "messy", "bun", "short"];
  const hair = { style: pick(styles), color: elder ? pick(["#9a9690", "#e0dcd4", "#c8c4bc"]) : pick(HAIR) };
  const look: CharacterLook = {
    name: "Villager",
    build: {
      height: kid ? 0.72 + r() * 0.08 : 0.92 + r() * 0.16,
      width: kid ? 0.82 : 0.92 + r() * 0.2,
      head: kid ? 0.95 : 0.96 + r() * 0.06,
      hunch: elder ? 0.1 : 0,
      belly: !kid && r() < 0.2 ? 0.4 + r() * 0.4 : 0,
    },
    skin: pick(SKINS),
    blush: "#f39a8a",
    face: { nose: r() < 0.3 ? "round" : "button", freckles: kid && r() < 0.5 ? "#b8704e" : undefined, lashes: skirt && r() < 0.6 },
    hair,
    top: pick(TOPS),
    topStyle: r() < 0.35 ? "knit" : r() < 0.5 ? "shirt" : "plain",
    bottom: { type: kid && !skirt ? "shorts" : skirt ? "skirt" : "trousers", color: pick(BOTTOMS) },
    boots: { color: pick(BOOTS) },
  };
  if (!kid && r() < 0.3) look.scarf = { color: pick(["#a8584a", "#6f7f96", "#c9a046", "#7a8a6a"]) };
  if (!kid && r() < 0.25) look.hat = r() < 0.5 ? { type: "wide", color: pick(["#6e5a40", "#8a7a5a"]), band: "#3a2e22", size: 0.85 } : { type: "cap", color: pick(["#5a6a7a", "#7a5a4a"]) };
  if (elder && r() < 0.6) look.carry = { item: "cane", hand: "L" };
  else if (!kid && r() < 0.3) look.carry = { item: "basket", hand: "L" };
  return look;
};
