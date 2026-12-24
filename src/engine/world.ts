import type { Painter } from "./animation";
import { drawProp } from "./props";
import { gust } from "./living";
import type { WorldNode, Scene } from "./scene";
import type { Light } from "./lighting";
export function receive(
  base: string,
  n: WorldNode,
  nodes: WorldNode[],
  light: Light,
  pan: number,
) {
  if (!light || !n.surface || !/^#[0-9a-f]{6}$/i.test(base)) return base;
  const dx = light.x - pan * 0.45 - n.x,
    dy = light.y - n.y,
    d2 = dx * dx + dy * dy;
  const blocked = nodes.some((b) => {
    if (
      !b.collisionRadius ||
      b.hidden ||
      b.id === n.id ||
      b.condition === "Broken" ||
      b.surface === "Glass" ||
      b.kind === "Group" ||
      b.kind === "None"
    )
      return false;
    const t = ((b.x - n.x) * dx + (b.y - n.y) * dy) / Math.max(1, d2);
    return (
      t > 0 &&
      t < 1 &&
      Math.hypot(n.x + t * dx - b.x, n.y + t * dy - b.y) <
        b.collisionRadius * b.scale
    );
  });
  const gloss = {
    Metal: 0.84,
    Glass: 0.65,
    Wood: 0.26,
    Stone: 0.15,
    Fabric: 0.07,
    Rubber: 0.19,
  }[n.surface];
  const theta = (n.angle * Math.PI) / 180;
  const normal =
    (dx * Math.sin(theta) - dy * Math.cos(theta)) / Math.sqrt(1 + d2);
  const band = normal < -0.3 ? 0.12 : normal < 0.55 ? 0.46 : 1;
  const strength = (light.power * (blocked ? 0.08 : 1)) / (1 + d2 / 90000);
  const shine = gloss * Math.pow(Math.max(0, normal), 10) * strength;
  return (
    "#" +
    [1, 3, 5]
      .map((i) => {
        const albedo = parseInt(base.slice(i, i + 2), 16),
          key = parseInt(light.color.slice(i, i + 2), 16);
        return Math.min(
          255,
          Math.round(
            albedo * (0.61 + (band * strength * key) / 330) + key * shine,
          ),
        )
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}
export function resolveWorld(nodes: WorldNode[], progress = 0) {
  const u = Math.min(1, Math.max(0, progress));
  const t = u * u * (3 - 2 * u);
  if (t)
    nodes = nodes.map((n) => ({
      ...n,
      x: n.x + (n.driftX ?? 0) * t,
      y: n.y + (n.driftY ?? 0) * t,
      angle: n.angle + (n.spin ?? 0) * t,
    }));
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
  light: Light = null,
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
    const color = receive(n.color, n, nodes, light, pan);
    if (n.condition === "Broken") {
      for (let i = 0; i < 7; i++) {
        const x = i * 15 - 45,
          y = 18 + Math.sin(i * 13) * 12;
        c.poly(
          [x - 12, y + 8, x - 5, y - 18, x + 15, y + 6],
          i % 2 ? color : "#3a3042",
        );
      }
    } else
      switch (n.kind) {
        case "Artwork":
          for (const [kind, base, ...p] of n.art ?? []) {
            const ink = receive(base, n, nodes, light, pan);
            const [x, y, a, b, width] = p;
            switch (kind) {
              case "box":
                c.rect(x, y, a, b, ink);
                break;
              case "oval":
                c.dot(x, y, a, ink, b);
                break;
              case "line":
                c.line(x, y, a, b, width, ink);
                break;
              case "ring":
                c.ring(x, y, a, b, ink);
                break;
              case "halo":
                c.halo(x, y, a, ink);
                break;
              case "poly":
                c.poly(p, ink);
                break;
            }
          }
          break;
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
              finish:
                n.surface === "Stone" || n.surface === "Rubber"
                  ? "Wood"
                  : (n.surface ?? "Glow"),
              actuation: "Manual",
              opening: 0,
            },
            f,
          );
      }
    if (n.condition === "Cracked") {
      for (const [x, y, a, b] of [
        [-9, -21, 6, -4],
        [6, -4, -4, 5],
        [-4, 5, 10, 24],
        [6, -4, 20, -6],
      ]) {
        c.line(x + 1, y, a + 1, b, 5, "#fff3c388");
        c.line(x, y, a, b, 3, "#161425");
      }
    }
    if (n.condition === "Scorched") {
      for (let i = 0; i < 7; i++)
        c.dot(14 * Math.cos(i * 5), 12 * Math.sin(i), 11 + i, "#28161c77");
      c.line(-8, 8, 4, 3, 3, "#f8713d");
    }
    c.restore();
  }
}
