import { coast, fps, type Scene } from "./scene";
import { skeleton } from "./rig";
import { cameraView, rotatePoint } from "./camera";
import { contact } from "./interaction";
import { simulate } from "./physics";
import { motionAt } from "./motion";
import { sampleCast } from "./cast";
import { blockPair, ensembleAt, relayPlan, releaseGoal } from "./ensemble";

export function pose(s: Readonly<Scene>, f: number, w: number, h: number) {
  const base = attached(s, f, w, h);
  const relay = transfer(s, f, w, h, base);
  const current = { ...base, relay, frame: f, width: w, height: h };
  if (
    !s.simulation ||
    s.simulation === "Off" ||
    s.prop === "None" ||
    (current.interaction &&
      s.interaction !== "Off" &&
      s.interaction !== undefined)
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
  return {
    ...current,
    obstacle: obstacle ?? null,
    contacts: body.contacts,
    surface: body.surface,
    struck: body.struck,
  };
}
// Endpoints are sampled at their own source frames. Panning or scrubbing during
// flight must not move either end of the ballistic arc.
function transfer(
  s: Scene,
  f: number,
  w: number,
  h: number,
  p: ReturnType<typeof attached>,
) {
  const steps = relayPlan(s);
  if (!steps.length || f < steps[0].launch) return;
  const grip = (s.prop === "Lantern" ? 39 : -36) * (s.propScale ?? 1) * p.scale;
  function hand(i: number, time: number) {
    const a = ensembleAt(s, time, i)[0];
    const q = a.rig.hands[a.rig.hand];
    return { x: a.x + q.x * a.size, y: a.y + q.y * a.size + grip };
  }
  const index = steps.findLastIndex((r) => r.launch <= f);
  const { i, launch, land } = steps[index];
  const end = hand(i, Math.max(land, f));
  let { x, y } = end;
  if (f < land) {
    const start = attached(s, launch, w, h);
    const from = index
      ? hand(steps[index - 1].i, launch)
      : {
          x: start.x - start.pan + start.propX * start.scale,
          y: start.y + start.propY * start.scale,
        };
    const t = (f - launch) / (land - launch);
    x = from.x + (end.x - from.x) * t;
    y =
      from.y +
      (end.y - from.y) * t -
      0.5 * (s.gravity ?? 960) * ((land - launch) / fps) ** 2 * t * (1 - t);
  }
  p.propX = (x + p.pan - p.x) / p.scale;
  p.propY = (y - p.y) / p.scale;
  if (p.interaction) {
    p.interaction.propX = p.propX;
    p.interaction.propY = p.propY;
  }
  return {
    receiver: i,
    airborne: f < land,
    contact: f === land,
    release: f === launch,
  };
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
  const goal = releaseGoal(s, f, false);
  const rig = sampleCast(s, f, goal);
  const bones = s.ik && !rig ? skeleton(s, px, hand) : null;
  if (rig) {
    px = rig.hands[rig.hand].x;
    hand = rig.hands[rig.hand].y;
  }
  if (bones) {
    px = bones.right.wrist.x;
    hand = bones.right.wrist.y;
  }
  const py = hand - 42 + (s.action === "Float" ? Math.sin(4 * t) * 16 : 0);
  const interaction = contact(s, f, px, hand);
  const partner =
    s.partner && rig && interaction && !interaction.strike
      ? blockPair(s, f, interaction, rig)
      : undefined;
  if (interaction) {
    px = interaction.px;
    hand = interaction.hand;
  }
  const scale =
    (s.actorScale ?? 1) * (motion.moving ? 0.74 : interaction ? 0.76 : 1);
  const x =
      s.x +
      pan -
      (interaction
        ? interaction.distance * 0.5 * (s.actorScale ?? 1) * 0.76
        : 32) +
      motion.dx,
    y = partner
      ? 191 - 196 * scale + (s.y ?? 0) + motion.dy
      : (s.y ?? 0) + Math.sin(t * 3) * 2 + motion.dy - (motion.moving ? 64 : 0);
  const left = rig?.hands[0] ??
    bones?.left.wrist ?? {
      x: -86 * (s.reach ?? 1) - motion.swing * 44,
      y: 174 * (s.reach ?? 1),
    };
  const anchor =
    s.attachment === "Left hand"
      ? { x: left.x, y: left.y - 42 }
      : s.attachment === "Chest"
        ? (rig?.chest ?? { x: 0, y: 115 })
        : s.attachment === "World"
          ? { x: (pan - x) / scale, y: (145 - y) / scale }
          : { x: px, y: py };
  // A separately staged object remains the primary target if both are visible.
  const held = rig && rig.item !== "None" ? rig.anchor : undefined;
  const target = s.prop === "None" ? held : undefined;
  const propX = target?.x ?? interaction?.propX ?? anchor.x + (s.propX ?? 0),
    propY = target?.y ?? interaction?.propY ?? anchor.y + (s.propY ?? 0);
  return {
    goal,
    partner,
    rig,
    hasProp: !!held || (s.prop !== "None" && s.interaction !== "High five"),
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
