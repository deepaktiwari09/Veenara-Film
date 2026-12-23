import { z } from "zod";
import { total, type Timeline } from "./model";
import { wave } from "./engine/sound";
export const song = z.object({
  key: z.uuid(),
  name: z.string(),
  beats: z.array(z.int().nonnegative()),
  bpm: z.number().nonnegative(),
});
export type Song = z.infer<typeof song>;
export const direction = z.enum([
  "Follow scene",
  "Wonder",
  "Joy",
  "Suspense",
  "Urgency",
]);
export type Direction = z.infer<typeof direction>;
export function detect(x: Float32Array) {
  const beats: number[] = [],
    intervals = new Map<number, number>();
  let avg = 0,
    previous = 0;
  for (let i = 0; i < x.length; i += 480) {
    let energy = 0;
    for (let j = i; j < Math.min(i + 480, x.length); j++) energy += x[j] * x[j];
    const level = Math.sqrt(energy / 480);
    if (
      level > 0.015 &&
      level > avg * 1.65 &&
      level > previous * 1.22 &&
      i - (beats.at(-1) ?? -48000) > 12000
    ) {
      const gap = i - (beats.at(-1) ?? -48000);
      if (gap <= 48000) intervals.set(gap, (intervals.get(gap) ?? 0) + 1);
      beats.push(i);
    }
    avg = 0.94 * avg + 0.06 * level;
    previous = level;
  }
  const peak = [...intervals].sort((a, b) => b[1] - a[1])[0]?.[0];
  let samples = 0,
    count = 0;
  for (const [gap, hits] of intervals) {
    const period = gap < 16000 ? gap * 2 : gap;
    if (Math.abs(period - (peak < 16000 ? peak * 2 : peak)) <= 960) {
      samples += period * hits;
      count += hits;
    }
  }
  return { beats, bpm: count ? Math.round((2880000 * count) / samples) : 0 };
}
const themes = {
  Wonder: [0, 7, 14, 16, 11, 7, 4, 7],
  Joy: [0, 4, 7, 12, 9, 7, 4, 2],
  Suspense: [0, 1, 0, 7, 0, 6, 0, 1],
  Urgency: [0, 12, 3, 7, 0, 10, 7, 3],
};
export function score(t: Timeline, mood: Direction, bpm: number) {
  const n = total(t.clips) * 1600;
  if (n > 48000 * 180) throw Error("Score up to three minutes per timeline");
  const bytes = wave(n),
    view = new DataView(bytes.buffer);
  let start = 0;
  for (const c of t.clips) {
    const s = c.scene,
      end = start + (c.end - c.start) * 1600;
    const theme =
      mood === "Follow scene"
        ? (
            {
              Happy: "Joy",
              Angry: "Urgency",
              Shocked: "Suspense",
              Curious: "Wonder",
            } as const
          )[s.mood]
        : mood;
    const fast = s.gait === "Run" || theme === "Urgency";
    const step = 2880000 / bpm / (fast ? 2 : 1);
    const root =
      theme === "Suspense" ? 110 : theme === "Urgency" ? 146.83 : 196;
    for (let k = 0; start + Math.round(k * step) < end; k++) {
      const at = start + Math.round(k * step),
        hz = root * 2 ** (themes[theme][k % 8] / 12);
      const stop = Math.min(end, start + Math.round((k + 1) * step));
      for (let i = at; i < stop; i++) {
        const sec = (i - at) / 48000,
          a = sec * Math.PI * 2;
        const env =
          Math.min(1, sec * 140, (stop - i) / 650) *
          Math.exp(-sec * (fast ? 6 : 3));
        const bass = Math.sin((a * root) / 2) * (k % 4 === 0 ? 0.55 : 0.23);
        const note = Math.sin(a * hz) + 0.25 * Math.sin(a * hz * 2);
        for (let ch = 0; ch < 2; ch++)
          view.setInt16(
            44 + i * 4 + 2 * ch,
            10000 * env * (bass + note * (ch === k % 2 ? 1 : 0.72)),
            true,
          );
      }
    }
    start = end;
  }
  return bytes;
}
