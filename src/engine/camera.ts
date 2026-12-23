import type { Scene } from "./scene";
import type { pose } from "./stage";
import { compose } from "./director";
import { flightView } from "./flight";
export function cameraView(s: Scene, p: ReturnType<typeof pose>) {
  if (s.flight && s.flight !== "Off")
    return flightView(s, p.frame, p.width, p.height);
  if (s.direction && s.direction !== "Manual") return compose(s, p);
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
  const u = p.frame / Math.max(1, s.frames - 1);
  const t =
    s.moveEase === "Linear"
      ? u
      : s.moveEase === "Ease in"
        ? u * u
        : s.moveEase === "Ease out"
          ? u * (2 - u)
          : u * u * (3 - 2 * u);
  const strength = s.moveAmount ?? 1,
    phase = t * Math.PI * 2;
  let roll = s.roll ?? 0,
    parallax = 0;
  switch (s.cameraMove) {
    case "Dolly":
      magnification *= Math.pow(2, t * strength);
      break;
    case "Crane":
      y -= 185 * t * strength;
      x += 45 * Math.sin(Math.PI * t) * strength;
      break;
    case "Drone":
      x += strength * (t - 0.5) * 440;
      y -= strength * 185 * Math.sin(t * Math.PI);
      magnification *= Math.pow(0.7, Math.sin(t * Math.PI) * strength);
      roll += strength * 6 * Math.sin(phase);
      break;
    case "Orbit":
      parallax = 160 * strength * Math.sin(phase);
      x += parallax * 0.32;
      y += 16 * strength * Math.sin(phase * 2);
      magnification *= 1 + strength * 0.16 * (1 - Math.cos(phase));
      break;
    case "Handheld": {
      const a = p.frame / 30;
      x += strength * (4 * Math.sin(4 * a) + 2 * Math.cos(11 * a));
      y += strength * (3 * Math.cos(5 * a) + Math.sin(15 * a));
      roll += strength * 1.3 * Math.sin(3 * a);
      break;
    }
    case "Track actor":
    case "Track prop": {
      const prop = s.cameraMove === "Track prop" && s.prop !== "None";
      const weight = Math.abs(strength);
      x +=
        weight * (p.x + (prop ? p.propX * p.scale : 0) + (s.cameraX ?? 0) - x);
      y +=
        weight * (p.y + (prop ? p.propY * p.scale : 0) + (s.cameraY ?? 0) - y);
      break;
    }
    case "Custom": {
      const curve = (control: number, end: number) =>
        strength * (2 * (1 - t) * t * control + t * t * end);
      x += curve(s.controlX ?? 80, s.endX ?? 160);
      y += curve(s.controlY ?? -120, s.endY ?? 0);
      roll += strength * t * (s.endRoll ?? 0);
      magnification *= Math.pow(s.endZoom ?? 1, t * strength);
      break;
    }
  }
  return {
    parallax,
    x,
    y,
    z: (p.z * magnification * (s.focalLength ?? 50)) / 50,
    angle: (roll * Math.PI) / 180,
  };
}
export function rotatePoint(x: number, y: number, angle: number) {
  const a = Math.cos(angle),
    b = Math.sin(angle);
  return { x: x * a - y * b, y: x * b + y * a };
}
export function blurAt(s: Scene, plane: Scene["focusPlane"], z: number) {
  if (s.direction && s.direction !== "Manual") {
    if (s.focusStyle === "Deep" || plane === "Actor") return 0;
    return Math.min(20, z * (s.focusStyle === "Shallow" ? 4 : 1.25));
  }
  return (s.focusPlane ?? "Actor") === plane
    ? 0
    : Math.min(24, (s.defocus ?? 0) * z);
}
