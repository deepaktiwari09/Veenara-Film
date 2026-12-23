import type { Scene } from "./scene";
import { resolveWorld } from "./world";
type Segment = { start: number; end: number; scene: Scene };
export function planFlight(
  clips: Segment[],
  flight: NonNullable<Scene["flight"]>,
  span: number,
  altitude: number,
  avoid: boolean,
) {
  const frames = clips.reduce((total, c) => total + c.end - c.start, 0);
  const path = Array.from(
    { length: 65 },
    (_, i) => altitude - (flight === "Rise" ? (180 * i) / 64 : 0),
  );
  if (avoid && flight !== "Off") {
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
        ? { flight }
        : {
            flight,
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
