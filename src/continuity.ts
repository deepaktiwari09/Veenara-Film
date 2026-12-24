import { groups, revise, type Scene, type Clip, fieldChanged } from "./model";
import { effects } from "./engine/scene";
import { sourceAt } from "./engine/remap";
import { movingRoots } from "./engine/physics";
export const scopes = [
  "Location and layers",
  "Layers only",
  "Matching objects",
  "Continue final world",
] as const;
export type Scope = (typeof scopes)[number];
export function finalWorld(c: Clip) {
  const s = c.scene;
  const u = Math.min(
    1,
    sourceAt(c, c.end - 1) / Math.max(1, (s.sourceSpan ?? s.frames) - 1),
  );
  const weight = u * u * (3 - 2 * u);
  // Bake local transforms only. Resolving parent transforms here would apply them twice.
  return (
    s.world &&
    structuredClone(movingRoots(s, sourceAt(c, c.end - 1))).map(
      ({ driftX, driftY, spin, ...n }) => ({
        ...n,
        x: Math.max(-1600, Math.min(1600, n.x + (driftX ?? 0) * weight)),
        y: Math.max(-1000, Math.min(1000, n.y + (driftY ?? 0) * weight)),
        angle: ((n.angle + (spin ?? 0) * weight + 900) % 360) - 180,
      }),
    )
  );
}
export function continueWorld(c: Clip): Partial<Scene> {
  return {
    ...inherit(c.scene, c.scene, "Location and layers"),
    world: finalWorld(c),
  };
}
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
    const patch =
      scope === "Continue final world"
        ? continueWorld(origin)
        : inherit(origin.scene, c.scene, scope);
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
