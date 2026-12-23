import {
  id,
  revise,
  sizes,
  type Timeline,
  type Clip,
  type Scene,
} from "./model";
import { chooseShot } from "./engine/director";
export const strategies = [
  "Auto",
  "Keep cameras",
  "Follow actor",
  "Follow prop",
] as const;
export type Strategy = (typeof strategies)[number];
export function framingPatch(
  c: Clip,
  ratio: Timeline["ratio"],
  strategy: Strategy,
  locked: boolean,
): Partial<Scene> {
  if (
    locked ||
    c.media ||
    c.locks.includes("Camera") ||
    strategy === "Keep cameras"
  )
    return {};
  const [w, h] = sizes[ratio],
    vertical = h > w;
  const s = c.scene;
  const auto = chooseShot({ ...s, direction: "Auto" });
  const direction =
    strategy === "Follow actor"
      ? "Follow"
      : strategy === "Follow prop"
        ? "Insert"
        : auto === "Establish" && vertical
          ? "Follow"
          : auto;
  return {
    flight: "Off",
    direction,
    lookRoom: vertical ? 0.32 : 0.78,
    headRoom: vertical ? 0.16 : 0.1,
    framingMargin: s.caption && s.script.trim() ? 0.2 : 0.12,
  };
}
export function adapt(
  t: Timeline,
  ratio: Timeline["ratio"],
  strategy: Strategy,
  locked: boolean,
  name: string,
) {
  const next = structuredClone(t);
  next.name = name;
  next.ratio = ratio;
  delete next.plan;
  for (const c of next.clips) {
    c.id = id();
    const patch = framingPatch(c, ratio, strategy, locked);
    if (Object.keys(patch).length)
      revise(c, patch, `Reframe ${t.ratio} → ${ratio}`);
  }
  return next;
}
