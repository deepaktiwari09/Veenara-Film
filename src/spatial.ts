import type { WorldNode } from "./engine/scene";
export const acousticControls = [
  ["width", "Stereo width", 0, 2, 0.05, 1],
  ["units", "Stage units per metre", 40, 300, 5, 100],
  ["occlusion", "Occlusion", 0, 1, 0.05, 0.85],
  ["roomScale", "Room size", 0.25, 3, 0.05, 1],
  ["wet", "Reflection send", 0, 1, 0.01, 0.18],
] as const;
export function obstruction(
  nodes: WorldNode[],
  listener: number[],
  source: number[],
) {
  const [x, y, z] = listener,
    [sx, sy, sz] = source;
  if (z <= sz) return 0;
  let transmission = 1;
  for (const node of nodes) {
    if (node.hidden || node.condition === "Broken") continue;
    const depth = node.depth * 22;
    if (depth <= sz || depth >= z) continue;
    const shape =
      node.kind === "Screen"
        ? [87, 63, 0.9]
        : node.kind === "Pillar"
          ? [28, 200, 0.95]
          : node.kind === "Rock"
            ? [62, 36, 0.8]
            : node.kind === "Tree"
              ? [38, 100, 0.4]
              : null;
    if (!shape) continue;
    const t = (z - depth) / (z - sz),
      angle = (node.angle * Math.PI) / 180;
    const dx = x + (sx - x) * t - node.x,
      dy = -(y + (sy - y) * t) - node.y;
    const u = dx * Math.cos(angle) + dy * Math.sin(angle),
      v = dy * Math.cos(angle) - dx * Math.sin(angle);
    const edge = Math.min(
      shape[0] * node.scale - Math.abs(u),
      shape[1] * node.scale - Math.abs(v),
    );
    transmission *= 1 - shape[2] * Math.min(1, Math.max(0, (edge + 8) / 16));
  }
  return 1 - transmission;
}
