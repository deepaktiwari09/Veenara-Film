import { z } from "zod";
import { gag } from "./comedy";
import { strip, mastering } from "./master";
import { fps, ratios, schema, total } from "./scene";

const frame = z.int().nonnegative();
const source = z.strictObject({ key: z.uuid(), name: z.string() });
const shot = z
  .strictObject({
    scene: schema,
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
    tracks: z.array(
      source.extend({
        at: frame,
        volume: z.number().min(0).max(1),
        foley: z.boolean().optional(),
        strip: strip.optional(),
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
