import { z } from "zod";
import { parts } from "./castOptions";
import { spaceSchema } from "./space";
export const sizes = {
  "16:9": [1920, 1080],
  "9:16": [1080, 1920],
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  "21:9": [2520, 1080],
  "4K": [3840, 2160],
} as const;
export const ratios = z.enum(Object.keys(sizes) as [keyof typeof sizes]);
const color = z.string().regex(/^#[a-f0-9]{6}$/i);
export const lens = {
  transition: z
    .enum([
      "Cut",
      "Hidden",
      "Match actor",
      "Match prop",
      "Wipe",
      "Object iris",
      "Dissolve",
    ])
    .optional(),
  bridgeFrames: z.int().min(2).max(90).optional(),
  bridgeColor: color.optional(),
  bridgeCurve: z
    .enum(["Smooth", "Linear", "Accelerate", "Decelerate"])
    .optional(),
  bridgeEdge: z.enum(["Left", "Right", "Top", "Bottom"]).optional(),
  flight: z
    .enum(["Off", "Glide", "Fly through", "Rise", "Story journey"])
    .optional(),
  flightKeys: z
    .array(
      z.tuple([
        z.number().min(0).max(1),
        z.number().min(-100000).max(100000),
        z.number().min(-100000).max(100000),
        z.number().min(0.1).max(6),
      ]),
    )
    .min(2)
    .max(600)
    .refine(
      (keys) => keys.every((k, i) => !i || k[0] > keys[i - 1][0]),
      "Journey keys must increase",
    )
    .optional(),
  flightOffset: z.int().min(-18000).max(18000).optional(),
  flightFrames: z.int().min(1).max(18000).optional(),
  flightSpan: z.number().min(-1000).max(1000).optional(),
  flightAltitude: z.number().min(-300).max(300).optional(),
  flightPath: z
    .string()
    .max(520)
    .regex(/^(?:-?\d{1,6},){64}-?\d{1,6}$/)
    .optional(),
  direction: z
    .enum([
      "Manual",
      "Auto",
      "Reaction",
      "Two shot",
      "Insert",
      "Establish",
      "Follow",
    ])
    .optional(),
  lookRoom: z.number().min(0).max(1).optional(),
  headRoom: z.number().min(0.03).max(0.35).optional(),
  framingMargin: z.number().min(0.03).max(0.3).optional(),
  focusStyle: z.enum(["Natural", "Deep", "Shallow"]).optional(),
  cameraMove: z
    .enum([
      "Off",
      "Dolly",
      "Crane",
      "Orbit",
      "Drone",
      "Track actor",
      "Track prop",
      "Handheld",
      "Custom",
    ])
    .optional(),
  moveAmount: z.number().min(-1).max(1).optional(),
  moveEase: z.enum(["Smooth", "Linear", "Ease in", "Ease out"]).optional(),
  controlX: z.number().min(-600).max(600).optional(),
  controlY: z.number().min(-480).max(480).optional(),
  endX: z.number().min(-600).max(600).optional(),
  endY: z.number().min(-480).max(480).optional(),
  endZoom: z.number().min(0.25).max(4).optional(),
  endRoll: z.number().min(-90).max(90).optional(),
  framing: z
    .enum(["Manual", "Wide", "Portrait", "Detail", "Object"])
    .optional(),
  cameraX: z.number().min(-640).max(640).optional(),
  cameraY: z.number().min(-480).max(480).optional(),
  focalLength: z.number().min(18).max(120).optional(),
  roll: z.number().min(-90).max(90).optional(),
  focusPlane: z.enum(["Actor", "Background", "Foreground"]).optional(),
  defocus: z.number().min(0).max(8).optional(),
};
export const lighting = {
  lightRig: z.enum(["Classic", "Studio", "Sun", "Prop", "Sweep"]).optional(),
  dayPhase: z.enum(["Original", "Dawn", "Day", "Sunset", "Night"]).optional(),
  keyColor: color.optional(),
  keyPower: z.number().min(0).max(1).optional(),
  keyX: z.number().min(-520).max(520).optional(),
  keyY: z.number().min(-360).max(280).optional(),
  shadowStrength: z.number().min(0).max(1).optional(),
  reflection: z.number().min(0).max(1).optional(),
  bloom: z.number().min(0).max(1).optional(),
};
export const effects = {
  effect: z
    .enum([
      "None",
      "Fire",
      "Smoke",
      "Water",
      "Electricity",
      "Explosion",
      "Debris",
      "Sparks",
    ])
    .optional(),
  emitter: z.enum(["World", "Prop", "Wrist"]).optional(),
  effectX: z.number().min(-600).max(600).optional(),
  effectY: z.number().min(-420).max(420).optional(),
  effectFrame: z.int().min(0).max(17999).optional(),
  effectLength: z.int().min(1).max(600).optional(),
  effectScale: z.number().min(0.1).max(4).optional(),
  particles: z.int().min(1).max(120).optional(),
  seed: z.int().min(1).max(999).optional(),
  behindActor: z.boolean().optional(),
};
export const living = {
  weather: z.enum(["Clear", "Snow", "Rain", "Leaves", "Mist"]).optional(),
  intensity: z.number().min(0).max(1).optional(),
  wind: z.number().min(-1).max(1).optional(),
  machinery: z.enum(["None", "Windmill", "Gears"]).optional(),
  machineX: z.number().min(-480).max(480).optional(),
  activity: z.enum(["None", "Birds", "Traffic", "Fireflies"]).optional(),
  activitySpeed: z.number().min(0).max(3).optional(),
};
export const physics = {
  simulation: z.enum(["Off", "Release", "Collision"]).optional(),
  releaseFrame: z.int().min(0).max(17999).optional(),
  gravity: z.number().min(0).max(2400).optional(),
  throwX: z.number().min(-900).max(900).optional(),
  throwY: z.number().min(-900).max(900).optional(),
  restitution: z.number().min(0).max(1).optional(),
  friction: z.number().min(0).max(1).optional(),
  massRatio: z.number().min(0.1).max(8).optional(),
  obstacleX: z.number().min(-300).max(300).optional(),
};
export const interactions = {
  interaction: z
    .enum(["Off", "High five", "Pass", "Catch", "Strike"])
    .optional(),
  cue: z.int().min(0).max(17999).optional(),
  duration: z.int().min(4).max(120).optional(),
  partnerCoat: color.optional(),
  partnerHair: color.optional(),
  separation: z.number().min(175).max(360).optional(),
  targetProp: z
    .enum(["Orb", "Flask", "Crystal", "Chest", "Lantern", "Fan"])
    .optional(),
  targetColor: color.optional(),
};
export const objectKinds = z.enum([
  "Orb",
  "Flask",
  "Crystal",
  "Chest",
  "Lantern",
  "Fan",
  "None",
]);
export const drawing = z
  .array(
    z
      .tuple([z.enum(["box", "oval", "line", "poly", "ring", "halo"]), color])
      .rest(z.number().min(-2400).max(2400))
      .refine(([kind, , ...n]) => {
        if (kind === "poly")
          return n.length >= 6 && n.length <= 48 && n.length % 2 === 0;
        if (kind === "line") return n.length === 5 && n[4] > 0;
        if (kind === "halo") return n.length === 3 && n[2] > 0;
        return n.length === 4 && n[2] > 0 && n[3] > 0;
      }, "Check shape coordinates and positive sizes"),
  )
  .min(1)
  .max(64);
export const worldNode = z.strictObject({
  velocity: z
    .strictObject({
      x: z.number().min(-2400).max(2400),
      y: z.number().min(-2400).max(2400),
      mass: z.number().min(0.1).max(100),
    })
    .optional(),
  collisionRadius: z.number().min(0).max(240).optional(),
  surface: z
    .enum(["Wood", "Metal", "Glass", "Fabric", "Stone", "Rubber"])
    .optional(),
  art: drawing.optional(),
  driftX: z.number().min(-1600).max(1600).optional(),
  driftY: z.number().min(-1000).max(1000).optional(),
  spin: z.number().min(-720).max(720).optional(),
  condition: z.enum(["Intact", "Cracked", "Scorched", "Broken"]).optional(),
  id: z.uuid(),
  parent: z.uuid().nullable(),
  name: z.string().max(80),
  kind: z.enum([
    "Group",
    "Artwork",
    "Tree",
    "Pillar",
    "Rock",
    "Screen",
    ...objectKinds.options,
  ]),
  x: z.number().min(-1600).max(1600),
  y: z.number().min(-1000).max(1000),
  depth: z.number().min(-10).max(10),
  angle: z.number().min(-180).max(180),
  scale: z.number().min(0.1).max(4),
  color,
  hidden: z.boolean(),
});
export type WorldNode = z.infer<typeof worldNode>;
export const worldSchema = z
  .array(worldNode)
  .max(64)
  .refine((nodes) => {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    if (byId.size !== nodes.length) return false;
    for (const n of nodes) {
      if (n.kind === "Artwork" && !n.art) return false;
      let parent = n.parent,
        levels = 0;
      while (parent) {
        const p = byId.get(parent);
        if (!p || ++levels > 8) return false;
        parent = p.parent;
      }
    }
    return true;
  }, "Invalid world hierarchy: check parents, cycles and depth (maximum 8)");
export const propDesign = {
  attachment: z.enum(["Right hand", "Left hand", "Chest", "World"]).optional(),
  finish: z
    .enum(["Glow", "Wood", "Metal", "Glass", "Fabric", "Liquid"])
    .optional(),
  opening: z.number().min(0).max(1).optional(),
  actuation: z.enum(["Manual", "Open", "Close", "Loop"]).optional(),
  hingeFrame: z.int().min(0).max(17999).optional(),
  partColor: color.optional(),
};
export const environments = {
  landscape: z
    .enum(["Classic", "Mountains", "Dunes", "Lake", "Pines"])
    .optional(),
  buildings: z.enum(["None", "Village", "Towers"]).optional(),
  room: z.enum(["Outside", "Study", "Workshop", "Gallery"]).optional(),
  architecture: color.optional(),
  terrain: color.optional(),
  horizon: z.number().min(-90).max(110).optional(),
  density: z.int().min(1).max(12).optional(),
  windowWidth: z.number().min(220).max(880).optional(),
};
export const behavior = {
  personality: z
    .enum(["Directed", "Curious", "Cautious", "Bold", "Playful"])
    .optional(),
  attention: z.enum(["Manual", "Camera", "Prop", "Left", "Right"]).optional(),
  stimulus: z.enum(["None", "Surprise", "Praise", "Threat"]).optional(),
  reactionFrame: z.int().min(0).max(17999).optional(),
  responsiveness: z.number().min(0).max(1).optional(),
};
export const motion = {
  curve: z
    .enum(["Original", "Linear", "Ease in", "Ease out", "Smooth", "Smoother"])
    .optional(),
  anticipation: z.number().min(0).max(1).optional(),
  followThrough: z.number().min(0).max(1).optional(),
  secondary: z.number().min(0).max(1).optional(),
  motionBlur: z.number().min(0).max(1).optional(),
  gait: z.enum(["Still", "Walk", "Run"]).optional(),
  gesture: z.enum(["Original", "Wave", "Point", "Reach", "Bow"]).optional(),
  blend: z.number().min(0).max(1).optional(),
  tempo: z.number().min(0.3).max(3).optional(),
  travel: z.number().min(-400).max(400).optional(),
  // Each pose stores an integer source frame, x, y and wrist height offset.
  motionKeys: z
    .string()
    .max(2400)
    .regex(/^(?:\d{1,5},-?\d{1,3},-?\d{1,3},-?\d{1,3};){0,80}$/)
    .optional(),
};
export const expression = {
  speechEnergy: z
    .string()
    .max(18000)
    .regex(/^[0-9a-f]*$/)
    .optional(),
  speechMood: z.enum(["Curious", "Happy", "Shocked", "Angry"]).optional(),
  gazeX: z.number().min(-1).max(1).optional(),
  gazeY: z.number().min(-1).max(1).optional(),
  glance: z.boolean().optional(),
  blinkPeriod: z.int().min(0).max(300).optional(),
  emotion: z.number().min(0).max(1).optional(),
  lipMode: z.enum(["Off", "Script", "Audio"]).optional(),
  lipFrames: z
    .string()
    .max(18000)
    .regex(/^[0-9a-f]*$/)
    .optional(),
};
export const rig = {
  ik: z.boolean().optional(),
  shoulderWidth: z.number().min(30).max(80).optional(),
  upperArm: z.number().min(35).max(125).optional(),
  forearm: z.number().min(35).max(125).optional(),
  leftWristX: z.number().min(-250).max(120).optional(),
  leftWristY: z.number().min(-150).max(280).optional(),
  rightOffsetX: z.number().min(-220).max(120).optional(),
  rightOffsetY: z.number().min(-150).max(160).optional(),
  reverseElbows: z.boolean().optional(),
  headTilt: z.number().min(-45).max(45).optional(),
};
export const wardrobe = {
  outfit: z.enum(["Coat", "Hoodie", "Uniform", "Overalls"]).optional(),
  hairstyle: z.enum(["Bun", "Crop", "Curls", "Ponytail"]).optional(),
  headwear: z.enum(["None", "Cap", "Beanie", "Headphones"]).optional(),
  accessory: z.enum(["None", "Scarf", "Pendant", "Bow tie"]).optional(),
  trim: color.optional(),
  fabricMotion: z.number().min(0).max(1).optional(),
};
export const puppet = z.strictObject({
  shirt: z.enum(parts.Shirt).optional(),
  jacket: z.enum(parts.Jacket).optional(),
  jacketColor: color.optional(),
  trousers: z.enum(parts.Trousers).optional(),
  neckwear: z.enum(parts.Neckwear).optional(),
  age: z.int().min(0).max(130),
  ears: z.enum(parts.Ears).optional(),
  mouth: z.enum(parts.Mouth).optional(),
  body: z.enum(parts.Body),
  head: z.enum(parts.Head),
  hair: z.enum(parts.Hair),
  beard: z.enum(parts.Beard),
  eyes: z.enum(parts.Eyes),
  brows: z.enum(parts.Brows),
  nose: z.enum(parts.Nose),
  glasses: z.enum(parts.Glasses),
  hat: z.enum(parts.Hat),
  outfit: z.enum(parts.Outfit),
  shoes: z.enum(parts.Shoes),
  prop: z.enum(parts.Prop),
  personality: z.enum(parts.Personality),
  pants: color,
  accent: color,
  shoeColor: color,
  height: z.number().min(0.75).max(1.25),
  stride: z.number().min(0.5).max(1.5),
  tempo: z.number().min(0.5).max(1.5),
});
const performer = z.strictObject({
  name: z.string().min(1).max(80),
  asset: z.uuid().optional(),
  version: z.int().positive(),
  puppet,
  skin: color,
  hair: color,
  coat: color,
  build: z.number().min(0.7).max(1.4).optional(),
  headSize: z.number().min(0.7).max(1.3).optional(),
  action: z.enum(parts.Action),
  mood: z.enum(parts.Mood),
  view: z.enum(parts.View),
  reaction: z.enum(parts.Mood).optional(),
  reactionFrame: z.int().min(0).max(17999).optional(),
});
export const cues = {
  partner: performer.optional(),
  ensemble: z
    .array(
      performer.extend({
        receiveAt: z.int().min(0).max(17999).optional(),
        airtime: z.int().min(4).max(90).optional(),
        x: z.number().min(-1600).max(1600),
        travel: z.number().min(-1600).max(1600),
        size: z.number().min(0.2).max(1.5),
        front: z.boolean(),
      }),
    )
    .max(32)
    .optional(),
  castBeats: z
    .array(
      z.strictObject({
        frame: z.int().min(0).max(17999),
        action: z.enum(parts.Action),
        mood: z.enum(parts.Mood),
        view: z.enum(parts.View),
        prop: z.enum(parts.Prop),
        turn: z.number().min(-8).max(8).optional(),
      }),
    )
    .min(1)
    .max(80)
    .refine(
      (list) => list.every((b, i) => !i || b.frame > list[i - 1].frame),
      "Cast beats must be in ascending frame order",
    )
    .optional(),
  angle: z.enum(parts.View).optional(),
  turn: z.number().min(-8).max(8).optional(),
  acting: z.enum(parts.Action).optional(),
  expressionName: z.enum(parts.Mood).optional(),
  fromMood: z.enum(parts.Mood).optional(),
  heldItem: z.enum(parts.Prop).optional(),
};
export const anatomy = {
  puppet: puppet.optional(),
  ...wardrobe,
  face: z.enum(["Soft", "Square", "Oval"]).optional(),
  eyes: z.enum(["Round", "Wide", "Narrow"]).optional(),
  nose: z.enum(["None", "Button", "Angular"]).optional(),
  ears: z.enum(["Round", "Pointed", "Small"]).optional(),
  freckles: z.boolean().optional(),
  headSize: z.number().min(0.7).max(1.3).optional(),
  build: z.number().min(0.7).max(1.4).optional(),
  torso: z.number().min(0.75).max(1.3).optional(),
  reach: z.number().min(0.8).max(1.3).optional(),
};
export const materials = {
  roughness: z.number().min(0).max(1).optional(),
  translucency: z.number().min(0).max(1).optional(),
  textureDensity: z.int().min(1).max(10).optional(),
  fillLevel: z.number().min(0).max(1).optional(),
  viscosity: z.number().min(0).max(1).optional(),
  physicalMaterial: z.boolean().optional(),
};
export const schema = z.strictObject({
  space: spaceSchema.optional(),
  sourceSpan: z.int().min(1).max(18000).optional(),
  ...lens,
  ...materials,
  ...lighting,
  ...effects,
  ...living,
  ...physics,
  ...interactions,
  world: worldSchema.optional(),
  ...environments,
  ...behavior,
  ...cues,
  ...motion,
  ...expression,
  ...rig,
  title: z.string().max(80),
  script: z.string(),
  prompt: z.string(),
  actor: z.string().min(1).max(48),
  castMode: z.enum(["On screen", "Off screen"]).optional(),
  backdrop: z.enum(["Standard", "Custom"]).optional(),
  hair: color,
  skin: color,
  coat: color,
  glasses: z.enum(["none", "round", "square"]),
  ...anatomy,
  setting: z.enum(["Observatory", "Forest", "Laboratory", "City"]),
  sky: color,
  prop: objectKinds,
  ...propDesign,
  glow: color,
  mood: z.enum(["Curious", "Happy", "Shocked", "Angry"]),
  action: z.enum(["Raise", "Float", "Wave", "Idle"]),
  camera: z.enum(["Push", "Pull", "Pan", "Still"]),
  frames: z.number().int().min(1).max(18000),
  x: z.number().min(-100).max(100),
  y: z.number().min(-150).max(150).optional(),
  actorScale: z.number().min(0.4).max(2).optional(),
  propX: z.number().min(-350).max(350).optional(),
  propY: z.number().min(-250).max(250).optional(),
  propScale: z.number().min(0.25).max(3).optional(),
  propAngle: z.number().min(-180).max(180).optional(),
  zoom: z.number().min(0.6).max(2),
  light: z.number().min(0).max(1),
  volume: z.number().min(0).max(1),
  fade: z.boolean(),
  caption: z.boolean(),
});
export type Scene = z.infer<typeof schema>;
// Preserve original timing and carry the last sampled velocity into a bounded coast.
export function coast(
  s: Scene,
  f: number,
  ease: (u: number) => number = (u) => u,
) {
  const end = (s.sourceSpan ?? s.frames) - 1;
  if (end <= 0) return 0;
  if (f <= end) return ease(f / end);
  const last = ease(1),
    speed = last - ease(1 - 1 / end);
  const limit = Math.min(18, Math.max(1, end * 0.25));
  return last + speed * limit * (1 - (1 - 1 / limit) ** (f - end));
}

export const fps = 30;
export const sampleRate = 48000;
export const samplesPerFrame = sampleRate / fps;
type Range = { start: number; end: number };
export const length = (c: Range) => c.end - c.start;
export const total = (clips: readonly Range[]) =>
  clips.reduce((t, c) => t + length(c), 0);
export function locate<T extends Range>(clips: readonly T[], frame: number) {
  if (!Number.isSafeInteger(frame) || frame < 0)
    throw RangeError("Invalid playhead");
  let offset = 0;
  for (const [index, c] of clips.entries()) {
    if (frame < offset + length(c))
      return { index, c, offset, local: frame - offset + c.start };
    offset += length(c);
  }
  throw Error("Playhead beyond timeline");
}
