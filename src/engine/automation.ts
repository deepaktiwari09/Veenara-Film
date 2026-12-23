import { z } from "zod";
const frame = z.int().nonnegative();
export const automation = z.object({
  fadeIn: frame,
  fadeOut: frame,
  keys: z
    .array(z.object({ frame, gain: z.number().min(0).max(2) }))
    .refine((keys) => keys.every((a, i) => !i || a.frame > keys[i - 1].frame)),
});
export type Automation = z.infer<typeof automation>;
export const unity: Automation = { fadeIn: 0, fadeOut: 0, keys: [] };
export function gainAt(a: Automation, sample: number, n: number) {
  const f = sample / 1600;
  const fade = Math.min(
    1,
    a.fadeIn ? f / a.fadeIn : 1,
    a.fadeOut ? (n - 1 - sample) / (1600 * a.fadeOut) : 1,
  );
  const keys = a.keys;
  if (!keys.length) return fade;
  let left = 0,
    right = keys.length;
  while (left < right) {
    const m = (left + right) >> 1;
    if (keys[m].frame <= f) left = m + 1;
    else right = m;
  }
  if (!left) return fade * keys[0].gain;
  const p = keys[left - 1],
    q = keys[left];
  return (
    fade *
    (q
      ? p.gain + ((q.gain - p.gain) * (f - p.frame)) / (q.frame - p.frame)
      : p.gain)
  );
}
export function peaks(channels: Float32Array[]) {
  const n = channels[0].length;
  const bins = new Float32Array(Math.ceil(n / 1600));
  for (const ch of channels)
    for (let i = 0; i < n; i++) {
      const k = Math.floor(i / 1600);
      bins[k] = Math.max(bins[k], Math.abs(ch[i]));
    }
  return bins;
}
