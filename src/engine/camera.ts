import type { Scene } from "./scene";
import type { pose } from "./stage";
export function cameraView(s: Scene, p: ReturnType<typeof pose>) {
  let x = s.cameraX ?? 0,
    y = s.cameraY ?? 0,
    magnification = 1;
  switch (s.framing) {
    case "Wide":
      magnification = 0.72;
      break;
    case "Portrait":
    case "Detail":
      x += p.x;
      y += p.y + (s.framing === "Detail" ? -42 : 10) * p.scale;
      magnification = (s.framing === "Detail" ? 2.2 : 1.42) / p.scale;
      break;
    case "Object":
      x += p.x + p.scale * p.propX;
      y += p.y + p.scale * p.propY;
      magnification = 2.5 / (p.scale * (s.propScale ?? 1));
      break;
  }
  return {
    x,
    y,
    z: (p.z * magnification * (s.focalLength ?? 50)) / 50,
    angle: ((s.roll ?? 0) * Math.PI) / 180,
  };
}
export function rotatePoint(x: number, y: number, angle: number) {
  const a = Math.cos(angle),
    b = Math.sin(angle);
  return { x: x * a - y * b, y: x * b + y * a };
}
export function blurAt(s: Scene, plane: Scene["focusPlane"], z: number) {
  return (s.focusPlane ?? "Actor") === plane
    ? 0
    : Math.min(24, (s.defocus ?? 0) * z);
}
