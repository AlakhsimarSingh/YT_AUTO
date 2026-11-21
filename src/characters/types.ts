import type { Vec3 } from "../world/layout";
import type { Shown } from "../world/writing";

export type HairStyle =
  | "bun" // Mira: top bun, fringe, side locks
  | "short"
  | "messy"
  | "ring" // balding, neat ring around the back
  | "tufts" // balding with wild side tufts (Tobin)
  | "curls" // curls peeking out under a headscarf (June)
  | "none";
export type HatType = "cap" | "wide" | "tophat" | "headscarf";

export type Accessory =
  | { type: "satchel"; color: string; strap: string; letter?: boolean }
  | { type: "chainOfOffice"; color: string }
  | { type: "bowtie"; color: string }
  | { type: "tie"; color: string } // a long necktie, in a waistcoat's V
  | { type: "suspenders"; color: string }
  | { type: "loupe"; band: string } // clockmaker's eyeglass pushed up on the forehead
  | { type: "watchChain"; color: string }
  | { type: "earrings"; color: string }
  | { type: "wristwatch"; strap: string; face: string; time: [hours: number, minutes: number] }; // on the left wrist; the hands never move

// Things held in one hand. They hang upright whatever the arm is doing.
export type CarryItem = "cane" | "basket" | "clipboard" | "lantern" | "mallet" | "wateringCan" | "suitcase" | "phone";

export type CharacterLook = {
  name: string;
  build: {
    height: number; // 1 = Mira
    width: number;
    head: number;
    belly?: number; // 0..1
    hunch?: number; // forward lean of the upper body, radians
  };
  skin: string;
  blush: string;
  eyes?: string;
  face?: {
    nose?: "button" | "round";
    brows?: "thin" | "normal" | "bushy";
    browColor?: string;
    lashes?: boolean;
    freckles?: string;
    smudge?: string; // e.g. flour on a cheek
    stubble?: string;
    sideburns?: string;
  };
  hair: { style: HairStyle; color: string; accent?: string };
  top: string;
  topStyle?: "plain" | "knit" | "shirt";
  collar?: string; // shirt collar colour
  sleeves?: "rolled";
  bottom: { type: "skirt" | "trousers" | "shorts"; color: string; trim?: string };
  legs?: string; // tights / stockings; defaults to trousers colour or skin under shorts
  socks?: string;
  scrapedKnees?: boolean;
  boots: { color: string; tall?: boolean };
  scarf?: { color: string; stripe?: string };
  apron?: { color: string; trim?: string; spoon?: boolean };
  dust?: string; // specks scattered over the clothes (flour)
  coat?: {
    color: string;
    buttons?: string;
    patches?: string[];
    long?: boolean; // down to the boots
    collar?: "lapel" | "high"; // high = turned up against the wind
    toggles?: string; // horn toggles instead of buttons
    belt?: string;
    hood?: boolean; // hood down, bunched at the back of the neck
    sheen?: boolean; // waxed / oilskin
  };
  waistcoat?: string;
  hat?: { type: HatType; color: string; band?: string; size?: number; feather?: string };
  glasses?: string;
  beard?: string;
  moustache?: { color: string; curled?: boolean };
  accessories?: Accessory[];
  carry?: { item: CarryItem; hand: "L" | "R" };
};

// All numeric so two faces can be blended frame by frame.
export type FaceState = {
  browAngle: number; // + inner ends up (sad/worried), - inner ends down (angry)
  browHeight: number;
  eyeOpen: number; // 1 normal, <1 narrowed, >1 wide
  happyEyes: number; // 0..1, ^^ closed-smile eyes
  mouthCurve: number; // -1 frown .. 1 smile
  mouthOpen: number; // 0..1 resting open amount (surprise, laugh)
  mouthWidth: number;
  blush: number; // 0..1
};

export type GestureName =
  | "idle"
  | "wave"
  | "point"
  | "handsOnHips"
  | "shrug"
  | "handToChest"
  | "think"
  | "cheer"
  | "hammer" // swinging a mallet down, again and again
  | "water" // watering can held out, pouring
  | "readPhone" // phone held up under the chin, reading it (carry "phone")
  | "write"; // a hand on the table, writing

// Everything a script can drive on a character for one frame.
export type CharacterPose = {
  position: Vec3;
  heading: number; // radians, 0 = facing +z
  walkPhase: number; // stride phase, advances with distance walked
  walk: number; // 0 idle .. 1 full stride
  lean: number; // extra forward lean
  headYaw: number;
  headPitch: number;
  headRoll: number;
  blink: number; // 0 open .. 1 closed
  talk: number; // 0..1 mouth opening from speech
  face: FaceState;
  gesture: { name: GestureName; weight: number; time: number };
  time: number; // seconds, drives breathing and idle motion
  sit?: number; // 0 standing .. 1 seated (legs forward; position is the seat height minus the hips)
  mouthShape?: { width: number; round: number }; // the sound being made (viseme); talk is how open
  carry?: { item: CarryItem; hand: "L" | "R" } | null; // overrides look.carry (null = empty-handed)
  phoneAtEar?: boolean; // on a call: phone at the left ear
  phoneHold?: number; // 0..1 how far the left hand is up holding it there (blends in and out)
  screen?: Shown | null; // what the phone in their hand shows
};
