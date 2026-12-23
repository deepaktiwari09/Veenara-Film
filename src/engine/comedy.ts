import { z } from "zod";
export const reactions = z.enum([
  "Laugh",
  "Applause",
  "Gasp",
  "Rimshot",
  "Boing",
  "Silence",
]);
export const gag = z.strictObject({
  kind: reactions,
  at: z.int().min(0).max(17999),
  frames: z.int().min(1).max(150),
  gain: z.number().min(0).max(1),
  crowd: z.int().min(1).max(24),
});
export type Gag = z.infer<typeof gag>;
// Reproducible crowd voices with individual pitch, arrival, rhythm and pan.
export function comedy(bytes: Uint8Array<ArrayBuffer>, events: Gag[]) {
  const pcm = new Int16Array(bytes.buffer, 44);
  for (const e of [...events].sort(
    (a, b) => Number(a.kind === "Silence") - Number(b.kind === "Silence"),
  )) {
    const start = e.at * 1600,
      n = Math.min(e.frames * 1600, pcm.length / 2 - start);
    if (n <= 0) continue;
    if (e.kind === "Silence") {
      pcm.fill(0, start * 2, (start + n) * 2);
      for (let j = 0; j < 240; j++)
        for (const frame of [start - 1 - j, start + n + j]) {
          if (frame >= 0 && frame < pcm.length / 2)
            for (let ch = 0; ch < 2; ch++) pcm[2 * frame + ch] *= j / 240;
        }
      continue;
    }
    const voices = e.kind === "Rimshot" || e.kind === "Boing" ? 1 : e.crowd;
    const sum = new Float32Array(n * 2);
    let seed = 431;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let v = 0; v < voices; v++) {
      const pan = voices === 1 ? 0.5 : rand(),
        base = 145 + rand() * 125,
        rate = 4 + rand() * 2;
      let phase = 0;
      const delay = v === 0 ? 0 : Math.floor(Math.min(n / 3, 8500) * rand());
      for (let i = delay; i < n; i++) {
        const t = (i - delay) / 48000,
          p = (t * rate) % 1,
          noise = rand() * 2 - 1;
        let x = 0;
        switch (e.kind) {
          case "Laugh": {
            phase +=
              (Math.PI *
                2 *
                base *
                (1.25 - 0.44 * p + 0.04 * Math.sin(39 * t))) /
              48000;
            const vowel =
              0.45 * Math.sin(phase) +
              0.27 * Math.sin(phase * 3) +
              0.18 * Math.sin(phase * 5);
            x =
              (vowel + 0.28 * noise) *
              Math.sin(Math.PI * p) ** 2 *
              Math.exp(-t * 0.86);
            break;
          }
          case "Applause":
            x = noise * Math.exp(-p * 21);
            break;
          case "Gasp":
            x =
              (0.48 * noise + 0.3 * Math.sin(6.283 * base * t * (1 + t))) *
              Math.sin((Math.PI * i) / n) ** 3;
            break;
          case "Rimshot":
            x =
              (noise + 0.5 * Math.sin(t * 1350)) * Math.exp(-t * 27) +
              0.55 * noise * Math.exp(-Math.abs(t - 0.17) * 8);
            break;
          case "Boing":
            x =
              Math.sin(6.283 * (t * 200 + 3 * Math.sin(32 * t))) *
              Math.exp(-t * 4);
        }
        const y = x * Math.min(1, (i - delay) / 80, (n - i) / 800);
        sum[i * 2] += y * (1 - pan);
        sum[i * 2 + 1] += y * pan;
      }
    }
    for (let i = 0; i < sum.length; i++) {
      const j = 2 * start + i;
      pcm[j] = Math.max(
        -32768,
        Math.min(
          32767,
          pcm[j] + 30000 * e.gain * Math.tanh(sum[i] / Math.sqrt(voices)),
        ),
      );
    }
  }
  return bytes;
}
