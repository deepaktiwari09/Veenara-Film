import { z } from "zod";
import type { Report, Finding } from "./quality";
const entry = z.object({
  date: z.string(),
  label: z.string(),
  frames: z.int().positive(),
  errors: z.int().nonnegative(),
  reviews: z.int().nonnegative(),
  changed: z.int().nonnegative(),
});
export const history = z.object({
  baseline: entry
    .extend({
      ratio: z.string(),
      pixels: z.array(z.string().regex(/^[A-Za-z0-9+/]{256}$/)).max(18000),
    })
    .optional(),
  log: z.array(entry).max(50),
});
export type History = z.infer<typeof history>;
export function signature(data: Uint8ClampedArray, w: number, h: number) {
  const sums = new Float64Array(192),
    counts = new Uint32Array(64);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const bin = Math.floor((y * 8) / h) * 8 + Math.floor((x * 8) / w);
      counts[bin]++;
      for (let c = 0; c < 3; c++)
        sums[bin * 3 + c] += data[(y * w + x) * 4 + c];
    }
  return btoa(
    String.fromCharCode(
      ...sums.map((v, i) => Math.round(v / counts[Math.floor(i / 3)])),
    ),
  );
}
export function compare(
  base: History["baseline"],
  pixels: string[],
  ratio: string,
): Report {
  const findings: Finding[] = [];
  let changed = 0,
    last = -2;
  if (base) {
    if (base.ratio !== ratio || base.frames !== pixels.length)
      findings.push({
        frame: 0,
        severity: "Review",
        code: "format-change",
        message: `Reference ${base.ratio} · ${base.frames}f, current ${ratio} · ${pixels.length}f`,
      });
    pixels.forEach((p, i) => {
      const prior = base.pixels[i];
      if (!prior || prior === p) return;
      const a = atob(prior),
        b = atob(p);
      let sum = 0,
        max = 0;
      for (let j = 0; j < a.length; j++) {
        const d = Math.abs(a.charCodeAt(j) - b.charCodeAt(j));
        sum += d;
        max = Math.max(d, max);
      }
      if (sum / 192 < 3 && max < 28) return;
      if (last !== i - 1)
        findings.push({
          frame: i,
          severity: "Review",
          code: "picture-change",
          message: `Picture differs from ${base.date} · mean Δ ${(sum / 192).toFixed(1)}, max Δ ${max}`,
        });
      last = i;
      changed++;
    });
  }
  return {
    stage: "Regression",
    summary: base
      ? `${changed} changed frames across ${Math.min(pixels.length, base.pixels.length)} comparable frames · ${base.date}`
      : "No approved picture reference",
    findings,
  };
}
export function record(
  previous: History | undefined,
  pixels: string[],
  ratio: string,
  reports: Report[],
  approve: boolean,
): History {
  const rows = reports.flatMap((r) => r.findings);
  const entry = {
    date: new Date().toISOString(),
    label: approve ? "Approved" : "Review",
    frames: pixels.length,
    errors: rows.filter((f) => f.severity === "Error").length,
    reviews: rows.filter((f) => f.severity === "Review").length,
    changed: rows.filter((f) => f.code === "picture-change").length,
  };
  return {
    baseline: approve ? { ...entry, pixels, ratio } : previous?.baseline,
    log: [entry, ...(previous?.log ?? [])].slice(0, 50),
  };
}
