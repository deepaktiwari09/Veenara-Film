import { cameraView } from "./camera";
import { lightAt } from "./lighting";
import { pose } from "./stage";
import { resolveWorld } from "./world";
import type { Scene } from "./scene";

// Callers map timeline time to source time before sampling. No playback history.
export function evaluateFrame(
  s: Readonly<Scene>,
  f: number,
  w: number,
  h: number,
) {
  const position = pose(s, f, w, h);
  const world = resolveWorld(
    s.world ?? [],
    f / Math.max(1, (s.sourceSpan ?? s.frames) - 1),
  );
  return {
    position,
    world,
    view: cameraView(s, position),
    light: lightAt(s, f, position),
  };
}
