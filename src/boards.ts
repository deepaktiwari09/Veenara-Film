import { z } from "zod";
import {
  defaults,
  groups,
  id,
  schema,
  type Timeline,
  type Scene,
} from "./model";
import { currentLines } from "./writing";
export const panelSchema = z.strictObject({
  id: z.uuid(),
  line: z.int().positive(),
  source: z.string(),
  note: z.string(),
  scene: schema,
  choice: z.enum(["Performance", "Establishing", "Close-up", "Insert"]),
});
export const boardsSchema = z.array(panelSchema).max(300);
export type Panel = z.infer<typeof panelSchema>;
export function panels(t: Timeline) {
  const lines = currentLines(t);
  const shots = t.clips.filter((c) => !c.media);
  return lines.flatMap((l, i): Panel[] => {
    if (!l.text.trim()) return [];
    const actor =
      shots.find((c) => c.scene.actor === l.speaker)?.scene ??
      shots[i % shots.length]?.scene ??
      defaults;
    const appearance = Object.fromEntries(
      [...groups.Character, ...groups.Environment, ...groups.Lighting].map(
        (k) => [k, actor[k]],
      ),
    );
    const prompt = l.reveal || l.text;
    const scene = schema.parse({
      ...defaults,
      ...appearance,
      actor: l.speaker.trim().slice(0, 48) || actor.actor,
      title: `Panel ${i + 1}`,
      script: l.kind === "Action" ? "" : l.text,
      prompt,
      prop: actor.prop,
      glow: actor.glow,
      action: l.kind === "Dialogue" ? "Wave" : "Idle",
      mood: /[?!？]/u.test(l.text) ? "Shocked" : l.payoff ? "Happy" : "Curious",
      effect: "None",
      frames: Math.min(
        18000,
        Math.max(36, Math.ceil(l.text.trim().split(/\s+/u).length * 12)),
      ),
    });
    return [
      {
        id: id(),
        source: l.text,
        line: i + 1,
        note: l.reveal ?? "",
        scene,
        choice: l.hook
          ? "Close-up"
          : l.kind === "Action"
            ? "Establishing"
            : "Performance",
      },
    ];
  });
}
export function panelScene(p: Panel): Scene {
  const direction =
    p.choice === "Close-up"
      ? "Reaction"
      : p.choice === "Establishing"
        ? "Establish"
        : p.choice === "Insert"
          ? "Insert"
          : "Follow";
  return { ...p.scene, direction };
}
