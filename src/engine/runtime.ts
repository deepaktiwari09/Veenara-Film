import { z } from "zod";
import { audioBindings } from "../audioBindings";
import { automation } from "./automation";
import { grade } from "./grade";
import { captions } from "./captions";
import { graphic } from "./graphics";
import { compositeSettings } from "./compositing";
import { remap, sourceAt } from "./remap";
import { curve } from "./curves";
import { gag } from "./comedy";
import { strip, mastering } from "./master";
import { fps, ratios, schema, total } from "./scene";

const frame = z.int().nonnegative();
const source = z.strictObject({ key: z.uuid(), name: z.string() });
const shot = z
  .strictObject({
    audioBindings,
    scene: schema,
    grade: grade.optional(),
    keys: curve.optional(),
    timeMap: remap.optional(),
    start: frame,
    end: frame,
    media: source
      .extend({
        audio: z.boolean(),
        thumb: z.string().regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/),
      })
      .optional(),
  })
  .refine(
    (c) => c.start < c.end && c.end <= c.scene.frames,
    "Invalid source trim",
  );

export const videoLane = z
  .object({
    name: z.string(),
    hidden: z.boolean(),
    mute: z.boolean(),
    locked: z.boolean(),
    items: z.array(
      z.object({
        at: frame,
        shot,
        opacity: z.number().min(0).max(1),
        composite: compositeSettings.optional(),
      }),
    ),
  })
  .refine((lane) => {
    const ordered = [...lane.items].sort((a, b) => a.at - b.at);
    return ordered.every(
      (a, i) =>
        !i ||
        a.at >=
          ordered[i - 1].at +
            ordered[i - 1].shot.end -
            ordered[i - 1].shot.start,
    );
  }, "Overlapping shots on one video lane");
export type VideoLane = z.infer<typeof videoLane>;
export function layers(lanes: VideoLane[] | undefined, f: number) {
  return (lanes ?? []).flatMap((lane, i) => {
    if (lane.hidden) return [];
    const item = lane.items.find(
      (a) => a.at <= f && f - a.at < a.shot.end - a.shot.start,
    );
    return item && item.opacity > 0
      ? [
          {
            ...item,
            local: sourceAt(item.shot, item.shot.start + f - item.at),
            i,
          },
        ]
      : [];
  });
}
export const runtimeSchema = z
  .strictObject({
    format: z.literal("video-agent.scene"),
    version: z.literal(1),
    fps: z.literal(fps),
    name: z.string(),
    ratio: ratios,
    clips: z.array(shot).min(1).max(18000),
    comedy: z.array(gag).optional(),
    master: mastering.optional(),
    video: z.array(videoLane).optional(),
    graphics: z.array(graphic).optional(),
    captions: captions.optional(),
    tracks: z.array(
      source.extend({
        at: frame,
        volume: z.number().min(0).max(1),
        foley: z.boolean().optional(),
        strip: strip.optional(),
        automation: automation.optional(),
      }),
    ),
  })
  .refine((t) => total(t.clips) <= 18000, "Runtime exceeds ten minutes");
export type Runtime = z.infer<typeof runtimeSchema>;

export function validate(value: unknown) {
  const parsed = runtimeSchema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw Error(
      `Invalid scene at ${issue.path.join(".") || "timeline"}: ${issue.message}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}
