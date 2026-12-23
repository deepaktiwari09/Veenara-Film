import { z } from "zod";
export const strip = z.object({
  voice: z.boolean(),
  pan: z.number().min(-1).max(1),
  endGain: z.number().min(0).max(2),
  bass: z.number().min(-12).max(12),
  treble: z.number().min(-12).max(12),
});
export const mastering = z.object({
  duck: z.number().min(0).max(24),
  threshold: z.number().min(-40).max(0),
  ratio: z.number().min(1).max(10),
  target: z.number().min(-30).max(-10),
});
export type Master = z.infer<typeof mastering>;
export type Strip = z.infer<typeof strip>;
export const flat: Strip = {
  voice: false,
  pan: 0,
  endGain: 1,
  bass: 0,
  treble: 0,
};
const db = (value: number) => 10 ** (value / 20);
export function channel(samples: Float32Array, settings: Strip, ch: number) {
  const bass = db(settings.bass) - 1,
    treble = db(settings.treble) - 1;
  const pan = Math.min(1, 1 + settings.pan * (ch ? 1 : -1));
  let low = 0,
    mid = 0;
  return (i: number) => {
    const x = samples[i];
    low += 0.023 * (x - low);
    mid += 0.41 * (x - mid);
    return (
      (x + low * bass + (x - mid) * treble) *
      pan *
      (1 + ((settings.endGain - 1) * i) / Math.max(1, samples.length - 1))
    );
  };
}
// BS.1770 K weighting at 48 kHz, stereo, 400 ms blocks with 75% overlap.
function filter(b0: number, b1: number, b2: number, a1: number, a2: number) {
  let u = 0,
    v = 0;
  return (x: number) => {
    const y = b0 * x + u;
    u = b1 * x - a1 * y + v;
    v = b2 * x - a2 * y;
    return y;
  };
}
export function loudness(x: Float32Array) {
  const bins = new Float64Array(Math.ceil(x.length / 9600));
  for (let c = 0; c < 2; c++) {
    const shelf = filter(
      1.53512486,
      -2.69169619,
      1.19839281,
      -1.69065929,
      0.73248077,
    );
    const high = filter(1, -2, 1, -1.99004745, 0.99007225);
    for (let i = c; i < x.length; i += 2)
      bins[Math.floor(i / 9600)] += high(shelf(x[i])) ** 2;
  }
  const blocks: number[] = [];
  for (let i = 0; i < Math.max(1, Math.floor(x.length / 9600) - 3); i++) {
    const energy =
      bins.slice(i, i + 4).reduce((a, b) => a + b, 0) /
      Math.min(19200, x.length / 2);
    if (energy > 10 ** ((-70 + 0.691) / 10)) blocks.push(energy);
  }
  if (!blocks.length) return -Infinity;
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const gate = mean(blocks) / 10;
  return -0.691 + 10 * Math.log10(mean(blocks.filter((v) => v >= gate)));
}
export function finishMix(x: Float32Array, voices: Float32Array, m: Master) {
  let side = 0,
    peak = 0,
    reduction = 1;
  const threshold = db(m.threshold);
  for (let i = 0; i < x.length; i += 2) {
    const level = Math.max(Math.abs(voices[i]), Math.abs(voices[i + 1]));
    side +=
      (Math.min(1, level * 25) - side) * (level * 25 > side ? 0.005 : 0.00015);
    const gain = db(-side * m.duck);
    x[i] = x[i] * gain + voices[i];
    x[i + 1] = x[i + 1] * gain + voices[i + 1];
    const amp = Math.max(Math.abs(x[i]), Math.abs(x[i + 1]));
    const desired =
      amp > threshold ? (amp / threshold) ** (1 / m.ratio - 1) : 1;
    reduction += (desired - reduction) * (desired < reduction ? 0.01 : 0.0002);
    x[i] *= reduction;
    x[i + 1] *= reduction;
    peak = Math.max(peak, amp * reduction);
  }
  const before = loudness(x);
  const trim = Number.isFinite(before)
    ? Math.min(db(m.target - before), db(-1) / peak)
    : 1;
  for (let i = 0; i < x.length; i++) x[i] *= trim;
  return {
    lufs: before + 20 * Math.log10(trim),
    peak: 20 * Math.log10(peak * trim),
  };
}
