import type { Scene } from "./engine/scene";
import { sourceAt, type MapPoint } from "./engine/remap";
export function transitionPreset(s: Scene) {
  return {
    transition: s.transition ?? "Cut",
    bridgeFrames: s.bridgeFrames ?? 12,
    bridgeColor: s.bridgeColor ?? "#17182d",
    bridgeCurve: s.bridgeCurve ?? "Smooth",
    bridgeEdge: s.bridgeEdge ?? "Left",
  };
}
export function wipeRect(
  edge: Scene["bridgeEdge"],
  w: number,
  h: number,
  t: number,
): [number, number, number, number] {
  switch (edge) {
    case "Top":
      return [0, 0, w, h * t];
    case "Bottom":
      return [0, h * (1 - t), w, h * t];
    case "Right":
      return [w * (1 - t), 0, w * t, h];
    default:
      return [0, 0, w * t, h];
  }
}
import { bounds } from "./engine/stage";
import { draw, canvasPainter } from "./canvas";
import { overlay } from "./engine/animation";
export function exposureBase(s: Scene): Scene {
  return s.motionBlur ? { ...s, caption: false, fade: false } : s;
}
type Shot = {
  scene: Scene;
  start: number;
  end: number;
  media?: unknown;
  timeMap?: MapPoint[];
};
export type CutContext = {
  clips: readonly Shot[];
  index: number;
  output?: number;
};
export function bridge({ clips, index }: CutContext, frame: number) {
  const shot = clips[index],
    next = clips[index + 1],
    prev = clips[index - 1];
  if (!shot || shot.media) return null;
  const duration = Math.min(
    shot.scene.bridgeFrames ?? 12,
    shot.end - shot.start,
  );
  const elapsed = frame - shot.start,
    remaining = shot.end - frame;
  const reveal =
    prev && !prev.media && prev.scene.transition === "Hidden"
      ? Math.min(
          prev.scene.bridgeFrames ?? 12,
          Math.floor((shot.end - shot.start) / 2),
        )
      : 0;
  const owner = elapsed < reveal ? prev.scene : shot.scene;
  const ease = (u: number) =>
    owner.bridgeCurve === "Linear"
      ? u
      : owner.bridgeCurve === "Accelerate"
        ? u * u
        : owner.bridgeCurve === "Decelerate"
          ? 1 - (1 - u) ** 2
          : u * u * (3 - 2 * u);
  if (elapsed < reveal)
    return {
      mode: "Hidden" as const,
      weight: 1 - ease(elapsed / reveal),
      color: prev.scene.bridgeColor,
      next: null,
    };
  const mode = shot.scene.transition;
  const length = Math.min(duration, shot.end - shot.start - reveal);
  if (!mode || mode === "Cut" || !next || next.media || remaining > length)
    return null;
  return {
    mode,
    weight: ease((length + 1 - remaining) / length),
    color: shot.scene.bridgeColor,
    next,
  };
}
const buffers = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export function shutter(f: number, start: number, amount: number) {
  const count = Math.min(f - start, 3);
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    frame: f - i - 1,
    alpha: amount * (0.36 - i * 0.1),
  }));
}
const exposure = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function motionBlur(
  canvas: HTMLCanvasElement,
  s: Scene,
  f: number,
  start: number,
) {
  if (!s.motionBlur || f <= start) return;
  let sample = exposure.get(canvas);
  if (!sample) {
    sample = document.createElement("canvas");
    exposure.set(canvas, sample);
  }
  if (sample.width !== canvas.width || sample.height !== canvas.height) {
    sample.width = canvas.width;
    sample.height = canvas.height;
  }
  const c = canvas.getContext("2d")!;
  c.save();
  try {
    c.resetTransform();
    c.filter = "none";
    for (const { frame, alpha } of shutter(f, start, s.motionBlur)) {
      draw(sample, { ...s, caption: false, fade: false }, frame);
      c.globalAlpha = alpha;
      c.drawImage(sample, 0, 0);
    }
  } finally {
    c.restore();
  }
}
export function composite(
  canvas: HTMLCanvasElement,
  scene: Scene,
  f: number,
  context?: CutContext,
) {
  motionBlur(canvas, scene, f, context?.clips[context.index]?.start ?? 0);
  if (scene.motionBlur)
    overlay(canvasPainter(canvas), canvas.width, canvas.height, scene, f);
  if (!context) return;
  const cut = bridge(context, context.output ?? f);
  if (!cut) return;
  const { mode, weight: t, next } = cut;
  const c = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height;
  c.save();
  try {
    c.resetTransform();
    c.globalAlpha = 1;
    c.filter = "none";
    if (mode === "Hidden") {
      c.fillStyle = cut.color ?? "#17182d";
      const edge = cut.next
        ? scene.bridgeEdge
        : context.clips[context.index - 1]?.scene.bridgeEdge;
      c.fillRect(...wipeRect(edge, w, h, t));
      return;
    }
    if (!next) return;
    let buffer = buffers.get(canvas);
    if (!buffer) {
      buffer = document.createElement("canvas");
      buffers.set(canvas, buffer);
    }
    if (buffer.width !== w || buffer.height !== h) {
      buffer.width = w;
      buffer.height = h;
    }
    const subject =
      scene.prop !== "None" && scene.interaction !== "High five"
        ? "Prop"
        : "Actor";
    if (mode === "Match actor" || mode === "Match prop") {
      const target =
        mode === "Match prop" &&
        next.scene.prop !== "None" &&
        next.scene.interaction !== "High five"
          ? subject
          : "Actor";
      const a = bounds(scene, f, w, h, target),
        b = bounds(next.scene, sourceAt(next, next.start), w, h, target);
      buffer.getContext("2d")!.drawImage(canvas, 0, 0);
      c.fillStyle = cut.color ?? "#17182d";
      c.fillRect(0, 0, w, h);
      c.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      const scale = 1 + (b.width / a.width - 1) * t;
      c.scale(scale, scale);
      c.drawImage(buffer, -a.x, -a.y);
      return;
    }
    draw(buffer, next.scene, sourceAt(next, next.start));
    if (mode === "Dissolve") c.globalAlpha = t;
    else {
      c.beginPath();
      if (mode === "Wipe") c.rect(...wipeRect(scene.bridgeEdge, w, h, t));
      else {
        const { x, y } = bounds(scene, f, w, h, subject);
        c.arc(
          x,
          y,
          Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * t,
          0,
          Math.PI * 2,
        );
      }
      c.clip();
    }
    c.drawImage(buffer, 0, 0);
  } finally {
    c.restore();
  }
}
