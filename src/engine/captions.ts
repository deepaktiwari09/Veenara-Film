import { z } from "zod";
import { total } from "./scene";
import type { Timeline } from "../model";
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const captions = z.object({
  ink: color,
  highlight: color,
  panel: color,
  size: z.number().min(2).max(10),
  y: z.number().min(8).max(92),
  font: z.enum(["system-ui", "serif", "monospace"]),
  bold: z.boolean(),
  direction: z.enum(["Auto", "LTR", "RTL"]),
  lines: z.array(
    z
      .object({
        at: z.int().nonnegative(),
        end: z.int().positive(),
        text: z.string(),
        starts: z.array(z.int().nonnegative()),
      })
      .refine((a) => a.end > a.at),
  ),
});
export type Captions = z.infer<typeof captions>;
export const standard: Captions = {
  ink: "#ffffff",
  highlight: "#ffdb62",
  panel: "#111529",
  size: 5,
  y: 81,
  font: "system-ui",
  bold: true,
  direction: "Auto",
  lines: [],
};
const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
export function tokens(text: string) {
  const words: string[] = [];
  let prefix = "";
  for (const s of segmenter.segment(text)) {
    if (s.isWordLike) {
      words.push(prefix + s.segment);
      prefix = "";
    } else if (words.length) words[words.length - 1] += s.segment;
    else prefix += s.segment;
  }
  return words.length ? words : text.trim() ? [text] : [];
}
export function generateCaptions(t: Timeline, fromShots = false) {
  const n = total(t.clips);
  let cursor = 0;
  const phrases =
    !fromShots && t.cues?.length
      ? t.cues
          .map((c) => {
            const audio = t.tracks?.findLast((a) => a.cueId === c.id);
            return {
              text: c.text,
              at: audio?.at ?? c.at,
              marks: audio?.alignment?.words,
              end: n,
            };
          })
          .sort((a, b) => a.at - b.at)
      : t.clips.map((c) => {
          const at = cursor;
          cursor += c.end - c.start;
          return { text: c.scene.script, at, end: cursor, marks: undefined };
        });
  const lines: Captions["lines"] = [];
  phrases.forEach(({ text, at, end, marks }, i) => {
    const words = tokens(text);
    const stop = Math.min(end, phrases[i + 1]?.at ?? n);
    if (!words.length || at >= stop) return;
    const timed = marks?.length === words.length ? marks : undefined;
    const starts = words.map((_, j) =>
      timed
        ? Math.min(stop - 1, at + Math.round(timed[j].ms * 0.03))
        : at + Math.floor(((stop - at) * j) / words.length),
    );
    for (let j = 0; j < words.length; j += 5) {
      const until =
        starts[j + 5] ?? (timed ? Math.min(stop, starts.at(-1)! + 24) : stop);
      if (until > starts[j])
        lines.push({
          at: starts[j],
          end: until,
          text: words
            .slice(j, j + 5)
            .join("")
            .trim(),
          starts: starts.slice(j, j + 5),
        });
    }
  });
  return lines;
}
export function paintCaptions(
  canvas: HTMLCanvasElement,
  c: Captions,
  frame: number,
) {
  const line = c.lines.find((l) => l.at <= frame && l.end > frame);
  if (!line) return;
  const ctx = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height;
  const size = (Math.min(w, h) * c.size) / 100;
  const words = tokens(line.text);
  const rtl =
    c.direction === "RTL" ||
    (c.direction === "Auto" && /^[^\p{L}]*[\u0590-\u08ff]/u.test(line.text));
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = 1;
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.font = `${c.bold ? 700 : 400} ${size}px ${c.font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const widths = words.map((a) => ctx.measureText(a).width);
  const width = widths.reduce((a, b) => a + b, 0);
  const scale = Math.min(1, (w * 0.86) / Math.max(1, width));
  ctx.translate(w / 2, (h * c.y) / 100);
  ctx.scale(scale, scale);
  ctx.fillStyle = c.panel;
  ctx.beginPath();
  ctx.roundRect(
    -width / 2 - size * 0.4,
    -size * 0.87,
    width + size * 0.8,
    size * 1.74,
    size * 0.23,
  );
  ctx.fill();
  const active =
    line.starts.length === words.length
      ? line.starts.findLastIndex((at) => at <= frame)
      : Math.floor((words.length * (frame - line.at)) / (line.end - line.at));
  let x = -width / 2;
  words.forEach((word, i) => {
    ctx.fillStyle = i === active ? c.highlight : c.ink;
    ctx.fillText(word, (rtl ? -1 : 1) * (x + widths[i] / 2), 0);
    x += widths[i];
  });
  ctx.restore();
}
