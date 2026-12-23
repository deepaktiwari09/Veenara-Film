import { length, total, type Timeline, type Scene } from "./model";
import type { MapPoint } from "./engine/remap";
export type Observation = {
  scene: Scene;
  start: number;
  end: number;
  timeMap?: MapPoint[];
  at: number;
  lane: number;
  locked: boolean;
};
export function observations(t: Timeline) {
  const shots: Observation[] = [],
    n = total(t.clips);
  let at = 0;
  for (const c of t.clips) {
    if (!c.media)
      shots.push({ ...c, at, lane: 1, locked: c.locks.includes("Character") });
    at += length(c);
  }
  for (const [i, lane] of (t.video ?? []).entries())
    if (!lane.hidden)
      for (const { at, shot, opacity } of lane.items) {
        if (!shot.media && opacity && at < n)
          shots.push({
            ...shot,
            end: Math.min(shot.end, shot.start + n - at),
            at,
            lane: i + 2,
            locked: false,
          });
      }
  return shots.sort((a, b) => a.at - b.at);
}
