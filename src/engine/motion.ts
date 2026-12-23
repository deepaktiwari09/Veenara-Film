import type { Painter } from "./animation";
import { coast, fps, type Scene } from "./scene";
export type Key = { frame: number; x: number; y: number; wrist: number };
export function keys(raw = ""): Key[] {
  return raw
    .split(";")
    .filter(Boolean)
    .map((row) => {
      const [frame, x, y, wrist] = row.split(",").map(Number);
      return { frame, x, y, wrist };
    })
    .sort((a, b) => a.frame - b.frame);
}
export function encode(list: Key[]) {
  return list.map((k) => `${k.frame},${k.x},${k.y},${k.wrist};`).join("");
}
export function progress(t: number, s: Partial<Scene>, keyed = false) {
  if (t <= 0 || t >= 1) return t;
  const base =
    s.curve === "Ease in"
      ? t * t
      : s.curve === "Ease out"
        ? t * (2 - t)
        : s.curve === "Smoother"
          ? t * t * t * (10 - 15 * t + 6 * t * t)
          : s.curve === "Smooth" ||
              ((!s.curve || s.curve === "Original") && keyed)
            ? t * t * (3 - 2 * t)
            : t;
  const pull = t < 0.32 ? Math.sin((t / 0.32) * Math.PI) ** 2 : 0;
  const settle = t > 0.65 ? Math.sin(((t - 0.65) / 0.35) * Math.PI) ** 2 : 0;
  return (
    base -
    0.23 * (s.anticipation ?? 0) * pull +
    0.22 * (s.followThrough ?? 0) * settle
  );
}
export function interpolate(
  list: Key[],
  frame: number,
  s: Partial<Scene> = {},
) {
  if (!list.length) return { x: 0, y: 0, wrist: 0 };
  const next = list.findIndex((k) => k.frame >= frame);
  if (next < 0) return list[list.length - 1];
  if (!next) return list[0];
  const a = list[next - 1],
    b = list[next];
  const t = (frame - a.frame) / (b.frame - a.frame),
    weight = progress(t, s, true);
  const mix = (a: number, b: number) => a + (b - a) * weight;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), wrist: mix(a.wrist, b.wrist) };
}
export function motionAt(s: Scene, f: number, px: number, hand: number) {
  const t = (f / fps) * (s.tempo ?? 1),
    u = Math.min(1, coast(s, f));
  const run = s.gait === "Run",
    moving = run || s.gait === "Walk",
    blend = s.blend ?? 1;
  const phase = t * (run ? 12 : 7),
    swing = moving ? Math.sin(phase) * blend : 0;
  const list = keys(s.motionKeys);
  const key = interpolate(list, f, s);
  const lag = s.secondary ?? 0;
  const past = lag ? interpolate(list, Math.max(0, f - 4), s) : key;
  const travel = coast(s, f, (u) => progress(u, s));
  const previous = coast(s, Math.max(0, f - 4), (u) => progress(u, s));
  const drift = (past.x - key.x + (previous - travel) * (s.travel ?? 0)) * lag;
  const inertia =
    lag * Math.sin((t - 0.15) * 5) * 0.055 + Math.tanh(drift / 50) * 0.18;
  let x = px,
    y = hand,
    nod = 0;
  switch (s.gesture) {
    case "Wave":
      x = 116 + Math.sin(t * 11) * 28;
      y = -22 + Math.cos(t * 11) * 9;
      break;
    case "Point":
      x = 192;
      y = 68;
      break;
    case "Reach":
      x = 108 + 64 * Math.sin(Math.PI * u);
      y = 104 - 80 * Math.sin(Math.PI * u);
      break;
    case "Bow":
      nod = Math.sin(Math.PI * u) * blend;
      break;
  }
  return {
    moving,
    run,
    swing,
    phase,
    nod,
    inertia,
    hand:
      hand +
      (y - hand) * blend +
      key.wrist -
      swing * 17 +
      (past.wrist - key.wrist) * lag * 0.6 +
      inertia * 46,
    px: px + (x - px) * blend + swing * 15,
    dx: key.x + (s.travel ?? 0) * (travel - 0.5) + swing * 6,
    dy: key.y - Math.abs(swing) * (run ? 21 : 11) + nod * 17,
  };
}
export function legs(c: Painter, s: Scene, m: ReturnType<typeof motionAt>) {
  const hip = 42 + 183 * (s.torso ?? 1);
  for (const side of [-1, 1]) {
    const step = m.swing * side,
      lift = Math.max(0, step) * (m.run ? 88 : 49);
    const x = side * 32,
      y = hip + 129 - lift,
      foot = x + step * (m.run ? 68 : 44);
    for (const [color, width] of [
      ["#17182d", 46],
      ["#514e72", 34],
    ] as const) {
      c.line(x, hip, x + step * 49, hip + 65 - lift * 0.7, width, color);
      c.line(x + step * 49, hip + 65 - lift * 0.7, foot, y, width, color);
    }
    c.rect(foot - 23, y - 13, 61, 36, "#17182d", 14);
    c.rect(foot - 18, y - 8, 51, 21, s.trim ?? s.coat, 9);
  }
}
