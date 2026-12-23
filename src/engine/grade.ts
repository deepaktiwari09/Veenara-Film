import { z } from "zod";
const channel = z.number().min(-1).max(1);
export const grade = z.object({
  exposure: z.number().min(-3).max(3),
  contrast: z.number().min(0).max(2),
  saturation: z.number().min(0).max(2),
  temperature: channel,
  tint: channel,
  balance: z.tuple([channel, channel, channel]),
  lut: z
    .array(z.tuple([channel, channel, channel]))
    .min(2)
    .max(4096)
    .optional(),
});
export type Grade = z.infer<typeof grade>;
export const neutral: Grade = {
  exposure: 0,
  contrast: 1,
  saturation: 1,
  temperature: 0,
  tint: 0,
  balance: [0, 0, 0],
};
export function readLut(text: string) {
  let n = 0;
  const rows: number[][] = [];
  for (const line of text.split(/\r?\n/)) {
    const raw = line.split("#")[0].trim();
    if (!raw || raw.startsWith("TITLE")) continue;
    const fields = raw.split(/\s+/);
    if (fields[0] === "LUT_1D_SIZE") n = Number(fields[1]);
    else if (
      fields[0] === "DOMAIN_MIN" &&
      fields.slice(1).every((v) => +v === 0)
    )
      continue;
    else if (
      fields[0] === "DOMAIN_MAX" &&
      fields.slice(1).every((v) => +v === 1)
    )
      continue;
    else rows.push(fields.map(Number));
  }
  if (!n || n !== rows.length || rows.flat().some((x) => x < 0 || x > 1))
    throw Error("Expected a normalized 1D .cube LUT");
  return grade.shape.lut.parse(rows);
}
export function tables(g: Grade) {
  const offsets = [g.temperature * 0.15, g.tint * 0.15, -g.temperature * 0.15];
  return offsets.map((bias, ch) =>
    Array.from({ length: 256 }, (_, i) => {
      const x = Math.min(
        1,
        Math.max(
          0,
          ((i / 255) * 2 ** g.exposure - 0.5) * g.contrast +
            0.5 +
            bias +
            g.balance[ch],
        ),
      );
      if (!g.lut) return x;
      const at = x * (g.lut.length - 1),
        left = Math.floor(at),
        p = at - left;
      return g.lut[left][ch] * (1 - p) + g.lut[Math.ceil(at)][ch] * p;
    }),
  );
}
export function correct(canvas: HTMLCanvasElement, g: Grade) {
  const ctx = canvas.getContext("2d")!,
    image = ctx.getImageData(0, 0, canvas.width, canvas.height),
    x = image.data;
  const [r, gc, b] = tables(g);
  for (let i = 0; i < x.length; i += 4) {
    const red = r[x[i]],
      green = gc[x[i + 1]],
      blue = b[x[i + 2]],
      y = 0.213 * red + 0.715 * green + 0.072 * blue;
    x[i] = 255 * (y + g.saturation * (red - y));
    x[i + 1] = 255 * (y + g.saturation * (green - y));
    x[i + 2] = 255 * (y + g.saturation * (blue - y));
  }
  ctx.putImageData(image, 0, 0);
}
export function scopes(data: Uint8ClampedArray) {
  const rgb = [0, 0, 0],
    bins = rgb.map(() => new Uint32Array(64));
  for (let i = 0; i < data.length; i += 4)
    for (let j = 0; j < 3; j++) {
      rgb[j] += data[i + j];
      bins[j][data[i + j] >> 2]++;
    }
  return { bins, mean: rgb.map((v) => (v * 4) / data.length / 255) };
}
