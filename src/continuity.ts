import { groups, revise, type Scene, type Clip, fieldChanged } from "./model";
import { effects } from "./engine/scene";
export const scopes = [
  "Location and layers",
  "Layers only",
  "Matching objects",
] as const;
export type Scope = (typeof scopes)[number];
export function inherit(
  source: Scene,
  dest: Scene,
  scope: Scope,
): Partial<Scene> {
  if (scope === "Matching objects") {
    const from = new Map(source.world?.map((n) => [n.id, n]));
    return {
      world: dest.world?.map((n) => {
        const old = from.get(n.id);
        if (!old || n.parent !== old.parent) return n;
        const { condition, x, y, angle, scale, hidden, depth } = old;
        return { ...n, condition, x, y, angle, scale, hidden, depth };
      }),
    };
  }
  if (scope === "Layers only") return { world: structuredClone(source.world) };
  return structuredClone(
    Object.fromEntries(
      groups.Environment.filter((k) => !Object.hasOwn(effects, k)).map((k) => [
        k,
        source[k],
      ]),
    ),
  );
}
export function carry(
  clips: Clip[],
  source: number,
  start: number,
  end: number,
  scope: Scope,
) {
  const origin = clips[source];
  const changed: number[] = [];
  for (let i = start; i <= end; i++) {
    const c = clips[i];
    if (c === origin || c.media || c.locks.includes("Environment")) continue;
    const patch = inherit(origin.scene, c.scene, scope);
    if (
      !groups.Environment.some(
        (k) =>
          Object.hasOwn(patch, k) &&
          fieldChanged(c.scene, { ...c.scene, ...patch }, k),
      )
    )
      continue;
    revise(c, patch, `World from shot ${source + 1}: ${origin.scene.title}`);
    changed.push(i);
  }
  return changed;
}
