import { z } from "zod";
export const modes = z.enum([
  "Linear",
  "Hold",
  "Smooth",
  "Ease in",
  "Ease out",
  "Bezier",
]);
export const keyframe = z.object({
  at: z.int().min(0).max(17999),
  x: z.number().min(-200).max(200),
  y: z.number().min(-200).max(200),
  scale: z.number().min(0.01).max(5),
  rotation: z.number().min(-1080).max(1080),
  opacity: z.number().min(0).max(1),
  mode: modes,
  a: z.number().min(0).max(1),
  b: z.number().min(0).max(1),
});
export const curve = z
  .array(keyframe)
  .max(18000)
  .refine(
    (keys) => keys.every((k, i) => !i || keys[i - 1].at < k.at),
    "Expected increasing keyframes",
  );
export type Key = z.infer<typeof keyframe>;
export const identity: Key = {
  at: 0,
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  opacity: 1,
  mode: "Linear",
  a: 0.25,
  b: 0.75,
};
export function evaluate(keys: Key[] | undefined, f: number): Key {
  if (!keys?.length) return { ...identity, at: f };
  let lo = 0,
    hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].at <= f) lo = mid + 1;
    else hi = mid;
  }
  const left = keys[lo - 1] ?? keys[0],
    right = keys[lo];
  if (!lo || !right || left.at === f) return { ...left, at: f };
  const u = (f - left.at) / (right.at - left.at),
    v = 1 - u;
  const p = {
    Linear: u,
    Hold: 0,
    Smooth: u * u * (3 - 2 * u),
    "Ease in": u * u,
    "Ease out": 1 - v * v,
    Bezier: 3 * v * v * u * left.a + 3 * v * u * u * left.b + u ** 3,
  }[left.mode];
  const out = { ...left, at: f };
  for (const k of ["x", "y", "scale", "rotation", "opacity"] as const)
    out[k] = left[k] + p * (right[k] - left[k]);
  return out;
}
export function styleAt(keys: Key[] | undefined, f: number, opacity = 1) {
  const a = evaluate(keys, f);
  return {
    transform: `translate(${a.x}%,${a.y}%) rotate(${a.rotation}deg) scale(${a.scale})`,
    opacity: opacity * a.opacity,
  };
}
export function place(
  canvas: HTMLCanvasElement,
  layer: HTMLCanvasElement,
  k: Key,
  alpha = 1,
  mask?: (ctx: CanvasRenderingContext2D) => void,
) {
  const ctx = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height;
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = alpha * k.opacity;
  ctx.translate(w * (0.5 + k.x / 100), h * (0.5 + k.y / 100));
  ctx.rotate((k.rotation * Math.PI) / 180);
  ctx.scale(k.scale, k.scale);
  mask?.(ctx);
  ctx.drawImage(layer, -w / 2, -h / 2, w, h);
  ctx.restore();
}
