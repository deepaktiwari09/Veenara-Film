import { z } from "zod";
import { schema, ratios } from "./engine/scene";

const name = z.string().trim().min(1).max(48);
export const outline = z
  .strictObject({
    name: z.string().trim().min(1).max(100),
    brief: z.string().trim().min(1).max(5000),
    ratio: ratios,
    shots: z
      .array(
        z.strictObject({
          title: z.string().trim().min(1).max(80),
          script: z.string().max(4000),
          action: z.string().trim().min(1),
          frames: schema.shape.frames,
          actor: name.nullable(),
          location: name,
        }),
      )
      .min(1)
      .max(50),
  })
  .refine(
    (o) => o.shots.reduce((n, s) => n + s.frames, 0) <= 18000,
    "Limit the complete timeline to 18000 frames.",
  );
export const castList = z
  .array(
    schema
      .pick({
        actor: true,
        skin: true,
        hair: true,
        coat: true,
        glasses: true,
        hairstyle: true,
        outfit: true,
        headwear: true,
        face: true,
      })
      .strict(),
  )
  .max(50);
export const buildSchema = z.object({
  id: z.uuid(),
  version: z.int().nonnegative(),
  idea: z.string(),
  requested: z
    .object({ name: z.string().min(1), ratio: ratios.optional() })
    .optional(),
  assisted: z.boolean(),
  stage: z.enum(["script", "cast", "approval", "sets", "shots", "review"]),
  status: z.enum(["queued", "running", "paused", "failed", "waiting"]),
  error: z.string().optional(),
  outline: outline.optional(),
  cast: castList.optional(),
  started: z.number(),
  shotTimes: z.array(z.number()),
  session: z.string(),
});
export type Build = z.infer<typeof buildSchema>;
