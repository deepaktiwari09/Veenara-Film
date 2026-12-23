import type { Scene } from "./scene";
import type { Painter } from "./animation";
export type Point = { x: number; y: number };
export function solve(
  root: Point,
  target: Point,
  upper: number,
  lower: number,
  bend: number,
) {
  const dx = target.x - root.x,
    dy = target.y - root.y;
  const dist = Math.hypot(dx, dy);
  const reach = Math.max(
    0.00001,
    Math.abs(upper - lower),
    Math.min(upper + lower, dist),
  );
  const ux = dist ? dx / dist : 0,
    uy = dist ? dy / dist : 1;
  const along = (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach);
  const across = bend * Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  return {
    root,
    elbow: {
      x: root.x + ux * along - uy * across,
      y: root.y + uy * along + ux * across,
    },
    wrist: { x: root.x + ux * reach, y: root.y + uy * reach },
    clamped: Math.abs(reach - dist) > 0.001,
  };
}
export function skeleton(s: Scene, x: number, y: number) {
  const width = (s.shoulderWidth ?? 54) * (s.build ?? 1),
    upper = (s.upperArm ?? 68) * (s.reach ?? 1),
    lower = (s.forearm ?? 78) * (s.reach ?? 1);
  const sign = s.reverseElbows ? -1 : 1;
  const right = solve(
    { x: width, y: 79 },
    { x: x + (s.rightOffsetX ?? 0), y: y + (s.rightOffsetY ?? 0) },
    upper,
    lower,
    sign,
  );
  const left = solve(
    { x: -width, y: 79 },
    { x: s.leftWristX ?? -86, y: s.leftWristY ?? 174 },
    upper,
    lower,
    sign,
  );
  return { left, right };
}
export function sleeves(
  c: Painter,
  s: Scene,
  bones: ReturnType<typeof skeleton>,
) {
  for (const arm of [bones.left, bones.right]) {
    const { root, elbow, wrist } = arm;
    for (const [color, width] of [
      ["#17182d", 45],
      [s.coat, 34],
    ] as const) {
      c.line(root.x, root.y, elbow.x, elbow.y, width, color);
      c.line(elbow.x, elbow.y, wrist.x, wrist.y, width, color);
    }
    c.dot(wrist.x, wrist.y, 21, "#17182d");
    c.dot(wrist.x, wrist.y, 16, s.skin);
  }
}
