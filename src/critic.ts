import { locate, total, type Timeline } from "./model";
import { sourceAt } from "./engine/remap";
import { feedbackSchema } from "./feedback";
export const passes = ["Normal", "Muted picture", "Audio only"] as const;
export type Pass = (typeof passes)[number];
export function question(t: Timeline, f: number, pass: Pass) {
  const ending = f >= total(t.clips) * 0.8;
  if (pass === "Audio only")
    return ending
      ? "Would a listener understand the outcome without seeing it?"
      : f < 90
        ? "What promise does the first sound make?"
        : "Which voice or effect is competing for attention?";
  if (pass === "Muted picture")
    return ending
      ? "What visible change proves the payoff?"
      : f < 90
        ? "What would make a scrolling viewer stop here?"
        : "Can you follow the choice and reaction without narration?";
  return ending
    ? "Did the ending answer the opening question?"
    : "What does a first-time viewer need to know next?";
}
export function critique(
  t: Timeline,
  f: number,
  pass: Pass,
  audience: string,
  text: string,
) {
  const { c, index, local } = locate(t.clips, f);
  const note = feedbackSchema.parse({
    frame: sourceAt(c, local),
    target: `${pass} · ${audience.trim() || "First-time viewer"} · timeline F${f}`,
    comment: text,
    resolved: false,
  });
  return { index, note };
}
