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
    for (let j = 0; j < next.length; j++)
      for (let k = j + 1; k < next.length; k++) {
        const a = next[j],
          vx = a.vx,
          vy = a.vy;
        collide(a, next[k], e);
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
// Root bodies live on the stage plane. Their children follow their solved transforms.
// Cache sparse checkpoints so long reverse scrubs do not retain every frame.
let motion: { key: string; states: Map<number, Body[]> } | undefined;
export function movingRoots(s: Scene, f: number) {
  const nodes = s.world ?? [];
  const active = nodes.filter(
    (n) =>
      n.velocity &&
      !n.parent &&
      n.collisionRadius &&
      !n.hidden &&
      n.kind !== "Group" &&
      n.kind !== "None" &&
      n.condition !== "Broken",
  );
  if (!active.length) return nodes;
  const span = Math.max(1, (s.sourceSpan ?? s.frames) - 1);
  const key = JSON.stringify([
    nodes,
    span,
    s.gravity,
    s.restitution,
    s.friction,
  ]);
  if (motion?.key !== key)
    motion = {
      key,
      states: new Map([
        [
          0,
          active.map((n) => ({
            x: n.x,
            y: n.y,
            vx: n.velocity!.x,
            vy: n.velocity!.y,
            mass: n.velocity!.mass,
            radius: Math.min(380, n.collisionRadius! * n.scale),
          })),
        ],
      ]),
    };
  const states = motion.states,
    index = Math.max(0, Math.min(17999, Math.floor(f)));
  let start = index;
  while (!states.has(start)) start--;
  let bodies = states.get(start)!;
  const ignored = new Set(active.map((n) => n.id));
  for (let j = 0; j < 8; j++)
    for (const n of nodes)
      if (n.parent && ignored.has(n.parent)) ignored.add(n.id);
  const solids = nodes.filter((n) => !ignored.has(n.id));
  for (let i = start + 1; i <= index; i++) {
    const prior = resolveWorld(solids, (i - 1) / span);
    const blocks: Blocker[] = [];
    resolveWorld(solids, i / span).forEach((node, j) => {
      if (
        node.collisionRadius &&
        !node.hidden &&
        node.kind !== "Group" &&
        node.kind !== "None" &&
        node.condition !== "Broken"
      )
        blocks.push({
          node,
          vx: (node.x - prior[j].x) * fps,
          vy: (node.y - prior[j].y) * fps,
        });
    });
    bodies = advance(
      bodies,
      s.gravity ?? 960,
      s.restitution ?? 0.55,
      s.friction ?? 0.22,
      blocks,
    );
    if (i % 60 === 0 || i === index) states.set(i, bodies);
    if (i > 1 && (i - 1) % 60) states.delete(i - 1);
  }
  return nodes.map((n) => {
    const i = active.indexOf(n);
    if (i < 0) return n;
    const b = bodies[i],
      bound = (v: number) => Math.max(-2400, Math.min(2400, v));
    return {
      ...n,
      x: b.x,
      y: b.y,
      driftX: undefined,
      driftY: undefined,
      velocity: { x: bound(b.vx), y: bound(b.vy), mass: b.mass },
    };
  });
}
export function worldAt(s: Scene, f: number) {
  return resolveWorld(
    movingRoots(s, f),
    f / Math.max(1, (s.sourceSpan ?? s.frames) - 1),
  );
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
      const prior = worldAt(s, f - 1);
      for (const [i, node] of worldAt(s, f).entries()) {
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
