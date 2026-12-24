import type { Scene } from "./scene";
import type { pose } from "./stage";

export function chooseShot(
  s: Scene,
  prop = s.prop !== "None" && s.interaction !== "High five",
) {
  const pair =
    s.interaction === "High five" ||
    (prop && s.interaction && s.interaction !== "Off");
  if (s.direction && s.direction !== "Manual" && s.direction !== "Auto") {
    if (s.direction === "Insert" && !prop) return "Reaction";
    return s.direction;
  }
  if (pair || s.partner) return "Two shot";
  if (s.stimulus && s.stimulus !== "None") return "Reaction";
  if (prop && s.attention === "Prop") return "Insert";
  if (s.travel || s.gait === "Walk" || s.gait === "Run") return "Follow";
  if (s.lipMode === "Script" || s.lipMode === "Audio" || s.script.trim())
    return "Reaction";
  return "Establish";
}
export function compose(s: Scene, p: ReturnType<typeof pose>) {
  const shot = chooseShot(s, p.hasProp),
    w = p.width,
    h = p.height,
    scale = p.scale;
  const margin = s.framingMargin ?? 0.12,
    top = s.headRoom ?? 0.13;
  const propX = p.x + p.propX * scale,
    propY = p.y + p.propY * scale;
  const head =
    (46 +
      112 * (s.headSize ?? 1) +
      (s.headwear && s.headwear !== "None" ? 32 : 0)) *
    scale;
  const gaze =
    s.attention === "Left"
      ? -1
      : s.attention === "Right"
        ? 1
        : s.attention === "Camera"
          ? 0
          : s.attention === "Prop" && p.hasProp
            ? Math.sign(p.propX)
            : Math.max(-1, Math.min(1, (s.gazeX ?? 0) + 0.4));
  let x = p.x,
    y = p.y,
    z = Math.min(w / 410, h / 540);
  if (shot === "Insert") {
    x = propX;
    y = propY;
    z =
      (Math.min(w, h) * (1 - 2 * margin)) / (170 * scale * (s.propScale ?? 1));
  } else if (shot === "Establish") {
    x = p.pan * 0.55;
    y = 0;
    z *= 0.73;
  } else if (shot === "Two shot") {
    const partner = p.interaction;
    const other = partner
      ? p.x + scale * (partner.strike ? partner.targetX : partner.distance)
      : propX;
    const left = Math.min(p.x, other) - 115 * scale,
      right = Math.max(p.x, other) + 115 * scale;
    const high = Math.min(p.y - head, propY - 55 * scale),
      low = Math.max(p.y + 245 * scale, propY + 55 * scale);
    z = Math.min(
      (w * (1 - 2 * margin)) / (right - left),
      (h * (1 - top - margin)) / (low - high),
    );
    x = (left + right) / 2;
    y = high + (h * (0.5 - top)) / z;
  } else {
    const close = shot === "Reaction";
    const height = head + scale * (close ? 93 : p.motion.moving ? 390 : 278);
    const lead = (s.lookRoom ?? 0.65) * 0.18 * gaze;
    z = Math.min(
      (h * (1 - top - margin)) / height,
      (w * (1 - 2 * margin - 2 * Math.abs(lead))) /
        (scale * (close ? 218 : 320)),
    );
    x += (w * lead) / z;
    y = p.y - head + (h * (0.5 - top)) / z;
  }
  return { x, y, z, angle: 0, parallax: 0 };
}
