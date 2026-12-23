import { z } from "zod";
const frame = z.int().min(0).max(17999);
export const remap = z
  .array(z.object({ at: frame, source: frame, smooth: z.boolean() }))
  .min(1)
  .max(18000)
  .refine((a) => a.every((p, i) => !i || p.at > a[i - 1].at));
export type MapPoint = z.infer<typeof remap>[number];
type Shot = { timeMap?: MapPoint[]; scene: { frames: number } };
export function timeAt(c: Shot, at: number) {
  const points = c.timeMap;
  if (!points?.length) return at;
  let lo = 0,
    hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].at <= at) lo = mid + 1;
    else hi = mid;
  }
  const a = points[lo - 1] ?? points[0],
    b = points[lo];
  const t = !lo || !b ? 0 : (at - a.at) / (b.at - a.at);
  return Math.min(
    c.scene.frames - 1,
    a.source +
      ((b?.source ?? a.source) - a.source) *
        (a.smooth ? t * t * (3 - 2 * t) : t),
  );
}
export function sourceAt(c: Shot, at: number) {
  return Math.round(timeAt(c, at));
}
export function retime(x: Float32Array, c: Shot, start: number, end: number) {
  const out = new Float32Array(1600 * (end - start));
  for (let f = start; f < end; f++) {
    const from = timeAt(c, f),
      speed =
        f === c.timeMap?.at(-1)?.at
          ? from - timeAt(c, f - 1)
          : timeAt(c, f + 1) - from;
    if (!speed) continue;
    for (let i = 0; i < 1600; i++) {
      const at = from * 1600 + (speed < 0 ? 1599 : 0) + speed * i;
      const left = Math.floor(at),
        u = at - left;
      out[(f - start) * 1600 + i] =
        (x[left] ?? 0) * (1 - u) + (x[left + 1] ?? 0) * u;
    }
  }
  return out;
}
