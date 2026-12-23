import { coast, fps, type Scene } from "./scene";
import { skeleton } from "./rig";
import { cameraView, rotatePoint } from "./camera";
import { contact } from "./interaction";
import { simulate } from "./physics";
import { motionAt } from "./motion";

export function pose(s: Readonly<Scene>, f: number, w: number, h: number) {
  const current = { ...attached(s, f, w, h), frame: f, width: w, height: h };
  if (
    !s.simulation ||
    s.simulation === "Off" ||
    s.prop === "None" ||
    current.interaction
  )
    return { ...current, obstacle: null, contacts: undefined };
  const release = s.releaseFrame ?? 0;
  const start = attached(s, Math.min(release, s.frames - 1), w, h);
  const [body, obstacle] = simulate(
    s,
    f - release,
    start.x - start.pan + start.scale * start.propX,
    start.y + start.scale * start.propY,
    36 * start.scale * (s.propScale ?? 1),
  );
  if (f >= release) {
    current.propX = (body.x + current.pan - current.x) / current.scale;
    current.propY = (body.y - current.y) / current.scale;
  }
  return { ...current, obstacle: obstacle ?? null, contacts: body.contacts };
}
function attached(s: Readonly<Scene>, f: number, w: number, h: number) {
  const u = coast(s, f),
    t = f / fps;
  const z =
    Math.min(h / 540, w / 410) *
    s.zoom *
    (1 + 0.18 * (s.camera === "Push" ? u : s.camera === "Pull" ? 1 - u : 0));
  const pan =
    s.camera === "Pan" && (!s.flight || s.flight === "Off")
      ? 90 * (0.5 - u)
      : 0;
  const lift =
    s.action === "Raise"
      ? Math.min(1, u * 1.85)
      : s.action === "Idle"
        ? 0
        : 0.85;
  let hand =
    107 - 100 * lift + (s.action === "Wave" ? Math.sin(t * 9) * 20 : 0);
  let px =
    (136 + (s.action === "Wave" ? Math.sin(t * 7) * 16 : 0)) * (s.reach ?? 1);
  const motion = motionAt(s, f, px, hand);
  px = motion.px;
  hand = motion.hand;
  const bones = s.ik ? skeleton(s, px, hand) : null;
  if (bones) {
    px = bones.right.wrist.x;
    hand = bones.right.wrist.y;
  }
  const py = hand - 42 + (s.action === "Float" ? Math.sin(4 * t) * 16 : 0);
  const interaction = contact(s, f, px, hand);
  if (interaction) {
    px = interaction.px;
    hand = interaction.hand;
  }
  const x =
      s.x +
      pan -
      (interaction
        ? interaction.distance * 0.5 * (s.actorScale ?? 1) * 0.76
        : 32) +
      motion.dx,
    y = (s.y ?? 0) + Math.sin(t * 3) * 2 + motion.dy - (motion.moving ? 64 : 0);
  const scale =
    (s.actorScale ?? 1) * (motion.moving ? 0.74 : interaction ? 0.76 : 1);
  const left = bones?.left.wrist ?? {
    x: -86 * (s.reach ?? 1) - motion.swing * 44,
    y: 174 * (s.reach ?? 1),
  };
  const anchor =
    s.attachment === "Left hand"
      ? { x: left.x, y: left.y - 42 }
      : s.attachment === "Chest"
        ? { x: 0, y: 115 }
        : s.attachment === "World"
          ? { x: (pan - x) / scale, y: (145 - y) / scale }
          : { x: px, y: py };
  const propX = interaction?.propX ?? anchor.x + (s.propX ?? 0),
    propY = interaction?.propY ?? anchor.y + (s.propY ?? 0);
  return {
    z,
    pan,
    lift,
    hand,
    px,
    py,
    x,
    y,
    scale,
    bones: interaction ? null : bones,
    interaction,
    motion,
    propX,
    propY,
  };
}
export type Target = "Actor" | "Prop";
export function bounds(
  s: Scene,
  f: number,
  w: number,
  h: number,
  target: Target,
) {
  const p = pose(s, f, w, h),
    view = cameraView(s, p);
  const { scale, x, y, propX, propY, motion } = p;
  const { z } = view;
  const actor = target === "Actor",
    size = z * scale * (actor ? 1 : (s.propScale ?? 1));
  const center = rotatePoint(
    x - view.x + (actor ? 0 : propX * scale),
    y - view.y + (actor ? (motion.moving ? 94 : 36) : propY) * scale,
    view.angle,
  );
  return {
    x: w / 2 + z * center.x,
    y: h / 2 + z * center.y,
    width: size * (actor ? 226 : 88),
    height: size * (actor ? (motion.moving ? 580 : 450) : 108),
    units: actor ? z : z * scale,
    degrees: (view.angle * 180) / Math.PI,
  };
}
const clamp = (v: number, max: number) =>
  Math.max(-max, Math.min(max, Math.round(v)));
export function moved(
  s: Scene,
  target: Target,
  dx: number,
  dy: number,
): Partial<Scene> {
  const local = rotatePoint(dx, dy, (-(s.roll ?? 0) * Math.PI) / 180);
  dx = local.x;
  dy = local.y;
  return target === "Actor"
    ? { x: clamp(s.x + dx, 100), y: clamp((s.y ?? 0) + dy, 150) }
    : {
        propX: clamp((s.propX ?? 0) + dx, 350),
        propY: clamp((s.propY ?? 0) + dy, 250),
      };
}
