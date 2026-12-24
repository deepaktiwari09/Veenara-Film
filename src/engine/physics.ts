import { fps, type Scene } from "./scene";
import { response } from "./materials";
import { resolveWorld } from "./world";
import type { WorldNode } from "./scene";
type Blocker = { node: WorldNode; vx: number; vy: number };
export type Body = {
  contacts?: Partial<Record<"floor" | "wall" | "body" | "world", number>>;
  surface?: WorldNode["surface"];
  struck?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
};
export function collide(a: Body, b: Body, e: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy);
  const overlap = a.radius + b.radius - d;
  if (overlap <= 0) return;
  const nx = d ? dx / d : 1,
    ny = d ? dy / d : 0;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  const impulse = (1 + e) * Math.max(0, closing);
  const fraction = b.mass / (a.mass + b.mass);
  for (const [body, weight] of [
    [a, -fraction],
    [b, 1 - fraction],
  ] as const) {
    body.x += weight * nx * overlap;
    body.y += weight * ny * overlap;
    body.vx += weight * nx * impulse;
    body.vy += weight * ny * impulse;
  }
}
function advance(
  bodies: Body[],
  g: number,
  e: number,
  friction: number,
  blocks: Blocker[],
) {
  const next: Body[] = bodies.map((b) => ({
    ...b,
    contacts: {},
    surface: undefined,
    struck: undefined,
  }));
  const dt = 1 / (fps * 8);
  for (let i = 0; i < 8; i++) {
    for (const b of next) {
      b.vy += g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    if (next[1]) {
      const a = next[0],
        vx = a.vx,
        vy = a.vy;
      collide(a, next[1], e);
      const speed = Math.hypot(vx - a.vx, vy - a.vy);
      if (speed > 12) a.contacts!.body = speed;
    }
    for (const b of next) {
      for (const { node, vx, vy } of blocks) {
        const dx = b.x - node.x + vx * (7 - i) * dt,
          dy = b.y - node.y + vy * (7 - i) * dt;
        const d = Math.hypot(dx, dy),
          overlap = b.radius + node.collisionRadius! * node.scale - d;
        if (overlap <= 0) continue;
        const nx = d ? dx / d : 0,
          ny = d ? dy / d : -1;
        b.x += nx * overlap;
        b.y += ny * overlap;
        const speed = (vx - b.vx) * nx + (vy - b.vy) * ny;
        if (speed <= 0) continue;
        const surface = node.surface ?? "Stone";
        const elastic = {
          Wood: 0.54,
          Stone: 0.82,
          Glass: 0.76,
          Metal: 0.94,
          Fabric: 0.08,
          Rubber: 1.12,
        }[surface];
        const impulse = (1 + Math.min(1, e * elastic)) * speed;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
        if (speed > Math.max(12, b.contacts!.world ?? 0)) {
          b.contacts!.world = speed;
          b.surface = surface;
          b.struck = node.id;
        }
      }
      if (b.y + b.radius >= 191) {
        b.y = 191 - b.radius;
        if (b.vy > 0) {
          if (b.vy > 30) b.contacts!.floor = b.vy;
          b.vy = b.vy < g * dt * 2 ? 0 : -b.vy * e;
          b.vx *= Math.pow(1 - friction, b.vy === 0 ? dt * 10 : 1);
        }
      }
      if (Math.abs(b.x) + b.radius > 390) {
        const side = Math.sign(b.x);
        b.x = side * (390 - b.radius);
        if (b.vx * side > 0) {
          if (Math.abs(b.vx) > 12) b.contacts!.wall = Math.abs(b.vx);
          b.vx *= -e;
        }
      }
    }
  }
  return next;
}
// Keep just the current trajectory. Rebuild from its launch state when
// editing any physical input; backward seeks reuse immutable samples.
let cache: { key: string; frames: Body[][] } | undefined;
export function simulate(
  s: Scene,
  age: number,
  x: number,
  y: number,
  radius: number,
) {
  const g = s.gravity ?? 960,
    { bounce: e, drag: friction } = response(s);
  const initial: Body[] = [
    { x, y, radius, vx: s.throwX ?? -160, vy: s.throwY ?? -220, mass: 1 },
  ];
  if (s.simulation === "Collision")
    initial.push({
      x: s.obstacleX ?? -105,
      y: 155,
      radius: 36,
      mass: s.massRatio ?? 1,
      vx: 0,
      vy: 0,
    });
  const world = s.world?.some((n) => n.collisionRadius) ? s.world : undefined;
  const span = Math.max(1, (s.sourceSpan ?? s.frames) - 1);
  const key = JSON.stringify([
    initial,
    g,
    e,
    friction,
    world,
    span,
    s.releaseFrame,
  ]);
  if (cache?.key !== key) cache = { key, frames: [initial] };
  const frames = cache.frames;
  const index = Math.max(0, Math.min(17999, Math.floor(age)));
  while (frames.length <= index) {
    const blocks: Blocker[] = [];
    if (world) {
      const f = (s.releaseFrame ?? 0) + frames.length;
      const prior = resolveWorld(world, (f - 1) / span);
      for (const [i, node] of resolveWorld(world, f / span).entries()) {
        if (
          !node.collisionRadius ||
          node.hidden ||
          node.condition === "Broken" ||
          node.kind === "Group" ||
          node.kind === "None"
        )
          continue;
        blocks.push({
          node,
          vx: (node.x - prior[i].x) * fps,
          vy: (node.y - prior[i].y) * fps,
        });
      }
    }
    frames.push(advance(frames[frames.length - 1], g, e, friction, blocks));
  }
  return frames[index];
}
