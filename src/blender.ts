import { sizes, length, type Timeline, type Clip, type Scene } from "./model";
import { pose } from "./engine/stage";
import { cameraView } from "./engine/camera";
import { sourceAt } from "./engine/remap";
import { z } from "zod";
export function exchange(c: Clip, ratio: Timeline["ratio"], count: number) {
  const [w, h] = sizes[ratio];
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > Math.min(length(c), 1800)
  )
    throw Error("Choose 1–1800 visible frames");
  return Array.from({ length: count }, (_, i) => {
    const f = sourceAt(c, c.start + i),
      p = pose(c.scene, f, w, h),
      view = cameraView(c.scene, p);
    return {
      x: view.x / 100,
      y: -view.y / 100,
      span: w / view.z / 100,
      roll: -view.angle,
      actor: [p.x / 100, -p.y / 100, 0],
      prop: [
        (p.x + p.propX * p.scale) / 100,
        -(p.y + p.propY * p.scale) / 100,
        0.4,
      ],
    };
  });
}
export function returnCamera(
  value: unknown,
  ratio: Timeline["ratio"],
): Partial<Scene> {
  const { x, y, span, roll } = z
    .object({
      x: z.number(),
      y: z.number(),
      span: z.number().positive(),
      roll: z.number(),
    })
    .parse(value);
  const [w, h] = sizes[ratio];
  const zoom = w / (100 * span * Math.min(h / 540, w / 410));
  return {
    camera: "Still",
    cameraMove: "Off",
    flight: "Off",
    direction: "Manual",
    framing: "Manual",
    cameraX: x * 100,
    cameraY: -y * 100,
    zoom: Math.max(0.6, Math.min(2, zoom)),
    focalLength: 50,
    roll: (-roll * 180) / Math.PI,
  };
}
