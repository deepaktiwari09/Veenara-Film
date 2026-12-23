import type { Painter } from "./animation";
import { drawProp } from "./props";
import { gust } from "./living";
import type { WorldNode, Scene } from "./scene";
export function resolveWorld(nodes: WorldNode[]) {
  const index = new Map(nodes.map((n) => [n.id, n]));
  const resolved = new Map<string, WorldNode>();
  function resolve(n: WorldNode): WorldNode {
    const cached = resolved.get(n.id);
    if (cached) return cached;
    if (!n.parent) return n;
    const p = resolve(index.get(n.parent)!);
    const r = (p.angle * Math.PI) / 180,
      a = Math.cos(r),
      b = Math.sin(r);
    const value = {
      ...n,
      x: p.x + p.scale * (a * n.x - b * n.y),
      y: p.y + p.scale * (b * n.x + a * n.y),
      angle: p.angle + n.angle,
      scale: p.scale * n.scale,
      depth: p.depth + n.depth,
      hidden: p.hidden || n.hidden,
    };
    resolved.set(n.id, value);
    return value;
  }
  return nodes.map(resolve).sort((a, b) => a.depth - b.depth);
}
export function paintWorld(
  c: Painter,
  s: Scene,
  f: number,
  pan: number,
  nodes: WorldNode[],
  front: boolean,
) {
  for (const n of nodes) {
    if (
      n.hidden ||
      n.kind === "Group" ||
      n.kind === "None" ||
      n.depth > 0 !== front
    )
      continue;
    c.save();
    c.translate(
      n.x + pan * (0.45 + Math.max(-10, Math.min(10, n.depth)) * 0.05),
      n.y,
    );
    c.rotate((n.angle * Math.PI) / 180);
    c.scale(n.scale, n.scale);
    const color = n.color;
    switch (n.kind) {
      case "Tree":
        c.translate(0, 92);
        c.rotate(gust(s, f) * 0.15);
        c.translate(0, -92);
        c.rect(-10, -40, 20, 132, "#312137");
        for (let i = 0; i < 3; i++)
          c.poly([-64, 42 - i * 42, 0, -76 - i * 42, 64, 42 - i * 42], color);
        break;
      case "Pillar":
        c.rect(-28, -200, 56, 400, color);
        c.rect(-26, -200, 12, 400, "#ffffff33");
        for (const y of [-199, 163]) c.rect(-43, y, 86, 36, color, 6);
        break;
      case "Rock":
        c.poly([-60, 23, -42, -23, 9, -41, 53, -20, 71, 28], color);
        c.poly([-42, -23, 9, -41, 53, -20, 14, 0], "#ffffff44");
        break;
      case "Screen":
        c.rect(-87, -63, 174, 126, "#151729", 8);
        c.rect(-78, -53, 156, 106, color, 5);
        break;
      default:
        drawProp(
          c,
          {
            ...s,
            prop: n.kind,
            glow: color,
            finish: "Glow",
            actuation: "Manual",
            opening: 0,
          },
          f,
        );
    }
    c.restore();
  }
}
