import { z } from "zod";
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
export const schema = z.strictObject({
  title: z.string().max(80),
  script: z.string(),
  prompt: z.string(),
  actor: z.string().min(1).max(48),
  hair: color,
  skin: color,
  coat: color,
  glasses: z.enum(["none", "round", "square"]),
  setting: z.enum(["Observatory", "Forest", "Laboratory", "City"]),
  sky: color,
  prop: z.enum(["Orb", "Flask", "Crystal", "None"]),
  glow: color,
  mood: z.enum(["Curious", "Happy", "Shocked", "Angry"]),
  action: z.enum(["Raise", "Float", "Wave", "Idle"]),
  camera: z.enum(["Push", "Pull", "Pan", "Still"]),
  frames: z.number().int().min(1).max(18000),
  x: z.number().min(-100).max(100),
  zoom: z.number().min(0.6).max(2),
  light: z.number().min(0).max(1),
  volume: z.number().min(0).max(1),
  fade: z.boolean(),
  caption: z.boolean(),
});
export type Scene = z.infer<typeof schema>;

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
