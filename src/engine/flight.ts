import type { Scene } from "./scene";
import { resolveWorld } from "./world";
import { worldAt } from "./physics";
import { pose } from "./stage";
import { ensembleAt, relayPlan } from "./ensemble";
import type { MapPoint } from "./remap";
type Segment = {
  start: number;
  end: number;
  scene: Scene;
  timeMap?: MapPoint[];
};
type Keys = NonNullable<Scene["flightKeys"]>;
function journey(clips: Segment[], frames: number, avoid: boolean) {
  if (frames < 2 || clips.length > 200)
    throw Error("Choose 2 or more frames and up to 200 shots.");
  const keys: Keys = [];
  let offset = 0;
  for (const c of clips) {
    const s = c.scene;
    const cue = Math.min(
      c.end - 1,
      Math.max(c.start, (s.cue ?? 0) + (s.duration ?? 24)),
    );
    const focus = s.partner ? cue : Math.floor((c.start + c.end - 1) / 2);
    const passes = relayPlan(s)
      .flatMap((r) => [r.launch, Math.round((r.land + r.launch) / 2), r.land])
      .filter((f) => f >= c.start && f < c.end);
    const reactions = (s.ensemble ?? []).flatMap((a) =>
      a.reaction &&
      a.reactionFrame !== undefined &&
      a.reactionFrame >= c.start + 6 &&
      a.reactionFrame < c.end - 6 &&
      Math.abs(a.reactionFrame - focus) >= 6
        ? [a.reactionFrame]
        : [],
    );
    for (const f of [
      ...new Set([c.start, focus, c.end - 1, ...reactions, ...passes]),
    ].sort((a, b) => a - b)) {
      const p = pose(s, f, 1080, 1920);
      const pair = p.interaction;
      const insert = f === focus && p.hasProp;
      const reaction = f === c.end - 1 && p.partner && pair;
      const catchLead = reaction && s.interaction === "Catch";
      const head = p.rig?.head;
      let x =
        p.x +
        (insert
          ? p.propX
          : catchLead
            ? (head?.x ?? 0)
            : reaction
              ? reaction.distance - p.partner!.rig.head.x
              : pair
                ? pair.distance / 2
                : (head?.x ?? 0)) *
          p.scale;
      let y =
        p.y +
        (insert
          ? p.propY
          : catchLead
            ? (head?.y ?? 0)
            : reaction
              ? p.partner!.rig.head.y
              : pair
                ? 0
                : (head?.y ?? 0)) *
          p.scale;
      let zoom = insert ? 1.65 : reaction ? 1.25 : pair ? 0.72 : 0.96;
      if (reactions.includes(f)) {
        const marks = ensembleAt(s, f)
          .filter((a) => s.ensemble![a.i].reactionFrame === f)
          .map((a) => a.x + a.rig.head.x * a.size);
        marks.push(p.x, p.x + (pair?.distance ?? 0) * p.scale);
        const left = Math.min(...marks),
          right = Math.max(...marks);
        x = (left + right) * 0.5;
        zoom = Math.max(0.1, Math.min(0.95, 365 / (right - left + 125)));
      }
      if (reaction && p.hasProp && !insert) {
        // Leave room for the item the receiver is now holding under their face.
        const bottom = p.y + (p.propY + 54 * (s.propScale ?? 1)) * p.scale;
        y = Math.max(y, bottom - 245 / zoom);
      }
      if (p.relay) {
        const a = ensembleAt(s, f).find((a) => a.i === p.relay!.receiver)!;
        const px = p.x + p.scale * p.propX,
          py = p.y + p.scale * p.propY;
        const hx = a.x + a.size * a.rig.head.x,
          hy = a.y + a.size * a.rig.head.y;
        x = (px + hx) / 2;
        y = (py + hy) / 2;
        zoom = Math.max(
          0.1,
          Math.min(
            1.15,
            350 / (Math.abs(px - hx) + 150),
            460 / (Math.abs(py - hy) + 160),
          ),
        );
      }
      if (s.castMode === "Off screen" || (!offset && f === c.start)) {
        x = 0;
        y = 0;
        zoom = 0.72;
      }
      if (offset && f === c.start && c.end - c.start > 2) continue;
      keys.push([(offset + f - c.start) / (frames - 1), x, y, zoom]);
    }
    offset += c.end - c.start;
  }
  if (keys.length > 600)
    throw Error(
      "More than 600 camera marks. Split the journey or synchronize supporting reactions.",
    );
  if (!avoid) return keys;
  // Check the interpolated path at every displayed frame, not just the shot anchors.
  const ceiling: number[] = [];
  for (const c of clips)
    for (let f = c.start; f < c.end; f++) {
      const [, x] = sampleJourney(keys, ceiling.length / (frames - 1));
      let limit = Infinity;
      for (const n of worldAt(c.scene, f)) {
        if (
          n.hidden ||
          n.depth <= 0 ||
          n.kind === "Group" ||
          n.kind === "None" ||
          n.condition === "Broken"
        )
          continue;
        const r = (n.collisionRadius || 75) * n.scale + 20;
        if (Math.abs(x - n.x) < r) limit = Math.min(limit, n.y - r);
      }
      ceiling.push(limit);
    }
  if (ceiling.every((y) => !Number.isFinite(y))) return keys;
  for (let i = 1; i < frames; i++)
    ceiling[i] = Math.min(ceiling[i], ceiling[i - 1] + 10);
  for (let i = frames - 2; i >= 0; i--)
    ceiling[i] = Math.min(ceiling[i], ceiling[i + 1] + 10);
  // Keep horizontal interpolation intact: lower both bounding keys for each blocked interval.
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1],
      b = keys[i];
    const min = Math.min(
      ...ceiling.slice(
        Math.round(a[0] * (frames - 1)),
        Math.round(b[0] * (frames - 1)) + 1,
      ),
    );
    if (min < -100000)
      throw Error("Foreground blocks this journey. Move the obstacle.");
    a[2] = Math.min(a[2], min);
    b[2] = Math.min(b[2], min);
  }
  return keys;
}
function sampleJourney(keys: Keys, u: number) {
  const b = keys.findIndex((k) => k[0] > u);
  if (b <= 0) return keys[b === 0 ? 0 : keys.length - 1];
  const left = keys[b - 1],
    right = keys[b],
    dt = right[0] - left[0];
  const t = (u - left[0]) / dt;
  const before = keys[b - 2] ?? left,
    after = keys[b + 1] ?? right;
  const channel = (i: number) => {
    const slope = (a: number[], b: number[]) =>
      (b[i] - a[i]) / Math.max(1e-9, b[0] - a[0]);
    const tangent = (a: number, b: number) =>
      a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    const d = slope(left, right);
    return (
      left[i] +
      (right[i] - left[i]) * t * t * (3 - 2 * t) +
      dt *
        t *
        (1 - t) *
        ((1 - t) * tangent(slope(before, left), d) -
          t * tangent(d, slope(right, after)))
    );
  };
  return [u, channel(1), channel(2), channel(3)];
}
export function planFlight(
  clips: Segment[],
  flight: NonNullable<Scene["flight"]>,
  span: number,
  altitude: number,
  avoid: boolean,
) {
  const frames = clips.reduce((total, c) => total + c.end - c.start, 0);
  if (
    flight !== "Off" &&
    (frames > 18000 || clips.some((c) => c.timeMap?.length))
  )
    throw Error(
      "Use up to 18,000 frames without speed remapping for one continuous camera.",
    );
  const keys =
    flight === "Story journey" ? journey(clips, frames, avoid) : undefined;
  const path = Array.from(
    { length: 65 },
    (_, i) => altitude - (flight === "Rise" ? (180 * i) / 64 : 0),
  );
  if (avoid && flight !== "Off" && !keys) {
    for (const clip of clips)
      for (const node of resolveWorld(clip.scene.world ?? [])) {
        if (
          node.hidden ||
          node.depth <= 0 ||
          node.kind === "Group" ||
          node.kind === "None"
        )
          continue;
        const radius =
          (
            { Tree: 180, Pillar: 210, Rock: 75, Screen: 110 } as Record<
              string,
              number
            >
          )[node.kind] ?? 82;
        const clearance =
          radius * node.scale + 28 + (flight === "Fly through" ? 32 : 0);
        for (let i = 0; i <= 64; i++) {
          const x = span * (i / 64 - 0.5);
          if (
            Math.abs(x - node.x) <= clearance + Math.abs(span) / 64 &&
            node.y + clearance >= path[i]
          )
            path[i] = Math.min(path[i], node.y - clearance);
        }
      }
    // Limit vertical speed on approach and departure without reducing clearance.
    for (let i = 1; i <= 64; i++) path[i] = Math.min(path[i], path[i - 1] + 12);
    for (let i = 63; i >= 0; i--) path[i] = Math.min(path[i], path[i + 1] + 12);
  }
  if (path.some((v) => v < -850))
    throw Error(
      "Foreground blocks this path. Move the obstacle or disable avoidance.",
    );
  const flightPath = path.map(Math.floor).join(",");
  let offset = 0;
  return clips.map((c) => {
    const patch: Partial<Scene> =
      flight === "Off"
        ? { flight, flightKeys: undefined }
        : {
            flight,
            flightKeys: keys,
            flightOffset: offset - c.start,
            flightFrames: frames,
            flightSpan: span,
            flightAltitude: altitude,
            flightPath,
          };
    offset += c.end - c.start;
    return patch;
  });
}
export function flightView(s: Scene, f: number, w: number, h: number) {
  const u = Math.min(
    1,
    Math.max(
      0,
      (f + (s.flightOffset ?? 0)) /
        Math.max(1, (s.flightFrames ?? s.sourceSpan ?? s.frames) - 1),
    ),
  );
  if (s.flight === "Story journey" && s.flightKeys) {
    const [, x, y, zoom] = sampleJourney(s.flightKeys, u);
    return {
      x,
      y,
      z: Math.min(w / 410, h / 540) * zoom,
      angle: 0,
      parallax: 0,
    };
  }
  const t = u * u * (3 - 2 * u),
    at = t * 64,
    i = Math.min(63, Math.floor(at)),
    fraction = at - i;
  const samples = s.flightPath?.split(",").map(Number);
  const y = samples
    ? samples[i] * (1 - fraction) + samples[i + 1] * fraction
    : (s.flightAltitude ?? 0);
  const fly = s.flight === "Fly through";
  return {
    x: (s.flightSpan ?? 440) * (t - 0.5),
    y,
    z: Math.min(w / 410, h / 540) * (fly ? 0.72 + 1.15 * t : 0.9),
    angle: fly ? 0.055 * Math.sin(2 * Math.PI * t) : 0,
    parallax: fly ? 90 * (t - 0.5) : 0,
  };
}
