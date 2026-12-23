import { fps, type Scene } from "./scene";
import { response } from "./materials";
export type Body = {
  contacts?: Partial<Record<"floor" | "wall" | "body", number>>;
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
function advance(bodies: Body[], g: number, e: number, friction: number) {
  const next: Body[] = bodies.map((b) => ({ ...b, contacts: {} }));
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
  const key = JSON.stringify([initial, g, e, friction]);
  if (cache?.key !== key) cache = { key, frames: [initial] };
  const frames = cache.frames;
  const index = Math.max(0, Math.min(17999, Math.floor(age)));
  while (frames.length <= index)
    frames.push(advance(frames[frames.length - 1], g, e, friction));
  return frames[index];
}
