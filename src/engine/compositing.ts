import { z } from "zod";
import { bounds } from "./stage";
import type { Scene } from "./scene";
export const compositeSettings = z.object({
  blend: z.enum([
    "normal",
    "screen",
    "multiply",
    "overlay",
    "difference",
    "lighten",
    "darken",
    "soft-light",
  ]),
  mask: z.enum(["None", "Ellipse", "Rectangle", "Diamond"]),
  track: z.enum(["Off", "Actor", "Prop"]),
  x: z.number().min(-100).max(100),
  y: z.number().min(-100).max(100),
  width: z.number().min(1).max(150),
  height: z.number().min(1).max(150),
});
export type Mask = z.infer<typeof compositeSettings>;
export const clearMask: Mask = {
  blend: "normal",
  mask: "None",
  track: "Off",
  x: 0,
  y: 0,
  width: 60,
  height: 60,
};
export function maskAt(
  m: Mask = clearMask,
  shot: { scene: Scene; media?: unknown },
  f: number,
  w: number,
  h: number,
) {
  const target =
    m.track !== "Off" &&
    !shot.media &&
    (m.track === "Actor" || shot.scene.prop !== "None")
      ? bounds(shot.scene, f, w, h, m.track)
      : null;
  const x = (target ? (target.x / w) * 100 : 50) + m.x,
    y = (target ? (target.y / h) * 100 : 50) + m.y;
  const a = m.width / 2,
    b = m.height / 2;
  const points =
    m.mask === "Diamond"
      ? [
          [x, y - b],
          [x + a, y],
          [x, y + b],
          [x - a, y],
        ]
      : [
          [x - a, y - b],
          [x + a, y - b],
          [x + a, y + b],
          [x - a, y + b],
        ];
  const clipPath =
    m.mask === "None"
      ? "none"
      : m.mask === "Ellipse"
        ? `ellipse(${a}% ${b}% at ${x}% ${y}%)`
        : `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(",")})`;
  return {
    style: { clipPath, mixBlendMode: m.blend },
    apply(ctx: CanvasRenderingContext2D) {
      ctx.globalCompositeOperation =
        m.blend === "normal" ? "source-over" : m.blend;
      if (m.mask === "None") return;
      ctx.beginPath();
      if (m.mask === "Ellipse")
        ctx.ellipse(
          (x / 100 - 0.5) * w,
          (y / 100 - 0.5) * h,
          (a * w) / 100,
          (b * h) / 100,
          0,
          0,
          2 * Math.PI,
        );
      else
        for (const [u, v] of points)
          ctx.lineTo((u / 100 - 0.5) * w, (v / 100 - 0.5) * h);
      ctx.closePath();
      ctx.clip();
    },
  };
}
