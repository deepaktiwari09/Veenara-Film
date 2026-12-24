import { z } from "zod";
import type { Scene } from "./engine/scene";

export const audioBinding = z
  .strictObject({
    key: z.uuid(),
    name: z.string(),
    role: z.enum(["Dialogue", "Narration", "Effect", "Ambience"]),
    trigger: z.enum([
      "Start",
      "Interaction",
      "Contact",
      "Camera midpoint",
      "Release",
    ]),
    offset: z.int().min(0).max(18000),
    frames: z.int().positive().max(18000).optional(),
    loop: z.boolean(),
    volume: z.number().min(0).max(1),
    source: z.string().optional(),
    line: z.string().optional(),
    speaker: z.string().optional(),
    take: z.int().positive().optional(),
    voice: z.int().positive().optional(),
  })
  .refine(
    (a) => !a.loop || a.role === "Effect" || a.role === "Ambience",
    "Speech cannot loop",
  );
export type AudioBinding = z.infer<typeof audioBinding>;
export const audioBindings = z.array(audioBinding).max(128).optional();
export function resolveBinding(
  c: { start: number; end: number; scene: Scene },
  a: AudioBinding,
) {
  let trigger = 0;
  if (a.trigger === "Camera midpoint") {
    if (
      c.scene.camera === "Still" &&
      (!c.scene.cameraMove || c.scene.cameraMove === "Off")
    )
      return;
    trigger = Math.floor(c.scene.frames / 2);
  } else if (a.trigger === "Release") {
    if (
      !c.scene.simulation ||
      c.scene.simulation === "Off" ||
      c.scene.prop === "None"
    )
      return;
    trigger = c.scene.releaseFrame ?? 0;
  } else if (a.trigger !== "Start") {
    if (!c.scene.interaction || c.scene.interaction === "Off") return;
    trigger =
      (c.scene.cue ?? 0) +
      (a.trigger === "Contact" ? (c.scene.duration ?? 24) : 0);
  }
  const frame = trigger + a.offset;
  const start = Math.max(c.start, frame);
  const stop = Math.min(c.end, frame + (a.frames ?? c.scene.frames));
  if (stop <= start) return;
  return { at: start - c.start, inPoint: start - frame, count: stop - start };
}
