import { z } from "zod";
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const pct = z.number().min(0).max(100);
export const graphic = z.object({
  kind: z.enum(["Title", "Lower third", "Callout"]),
  motion: z.enum(["Slide", "Pop", "Fade", "Still"]),
  text: z.string().max(140),
  subtitle: z.string().max(160),
  at: z.int().min(0).max(17999),
  frames: z.int().min(1).max(18000),
  x: pct,
  y: pct,
  targetX: pct,
  targetY: pct,
  size: z.number().min(2).max(12),
  ink: color,
  accent: color,
  panel: color,
});
export type Graphic = z.infer<typeof graphic>;
export const template = z.object({
  name: z.string().min(1).max(80),
  design: graphic,
});
export type Template = z.infer<typeof template>;
export function entrance(g: Graphic, f: number) {
  const age = f - g.at;
  if (age < 0 || age >= g.frames) return null;
  const t =
    g.motion === "Still"
      ? 1
      : Math.min(1, (age + 1) / 10, (g.frames - age) / 7);
  return {
    alpha: t,
    shift: g.motion === "Slide" ? (1 - t) ** 3 : 0,
    scale: g.motion === "Pop" ? 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 : 1,
  };
}
export function paintGraphics(
  canvas: HTMLCanvasElement,
  items: Graphic[],
  frame: number,
) {
  const w = canvas.width,
    h = canvas.height,
    ctx = canvas.getContext("2d")!;
  for (const g of items) {
    const e = entrance(g, frame);
    if (!e) continue;
    const unit = Math.min(w, h),
      size = (g.size * unit) / 100,
      x = (g.x * w) / 100 - e.shift * w * 0.24,
      y = (g.y * h) / 100;
    ctx.save();
    ctx.resetTransform();
    ctx.globalAlpha = e.alpha;
    ctx.translate(x, y);
    ctx.scale(e.scale, e.scale);
    ctx.font = `700 ${size}px system-ui`;
    const primary = ctx.measureText(g.text).width;
    ctx.font = `500 ${size * 0.56}px system-ui`;
    const width = Math.min(
        0.91 * w,
        Math.max(primary, ctx.measureText(g.subtitle).width) + size * 1.4,
      ),
      height = size * (g.subtitle ? 2.6 : 1.8);
    if (g.kind === "Callout") {
      const tx = (g.targetX * w) / 100 - x,
        ty = (g.targetY * h) / 100 - y;
      ctx.strokeStyle = g.accent;
      ctx.lineWidth = unit * 0.005;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = g.accent;
      ctx.beginPath();
      ctx.arc(tx, ty, size * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = g.panel;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -height / 2, width, height, size * 0.23);
    ctx.fill();
    ctx.fillStyle = g.accent;
    if (g.kind === "Title")
      ctx.fillRect(
        -width * 0.22,
        height / 2 - size * 0.08,
        width * 0.44,
        size * 0.12,
      );
    else ctx.fillRect(-width / 2, -height / 2, size * 0.13, height);
    ctx.textAlign = g.kind === "Lower third" ? "left" : "center";
    ctx.textBaseline = "middle";
    const left = g.kind === "Lower third" ? -width / 2 + size * 0.56 : 0;
    ctx.fillStyle = g.ink;
    if (g.subtitle) ctx.fillText(g.subtitle, left, size * 0.57, width - size);
    ctx.font = `700 ${size}px system-ui`;
    ctx.fillText(g.text, left, g.subtitle ? -size * 0.33 : 0, width - size);
    ctx.restore();
  }
}
