import { cameraView } from "./camera";
import { lightAt } from "./lighting";
import { pose } from "./stage";
import { ensembleAt } from "./ensemble";
import { worldAt } from "./physics";
import type { Scene } from "./scene";

// Callers map timeline time to source time before sampling. No playback history.
export function evaluateFrame(
  s: Readonly<Scene>,
  f: number,
  w: number,
  h: number,
) {
  const position = pose(s, f, w, h);
  const world = worldAt(s, f);
  return {
    position,
    ensemble: ensembleAt(s, f),
    world,
    view: cameraView(s, position),
    light: lightAt(s, f, position),
  };
}
