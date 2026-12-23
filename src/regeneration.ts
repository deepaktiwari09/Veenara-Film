import { bridge, type CutContext } from "./transition";
import {
  groups,
  type Group,
  type Scene,
  type Clip,
  type Protection,
} from "./model";
import type { Take } from "./takes";
export function selective(
  c: Clip,
  take: Take,
  selected: Group[],
  locks: Protection[],
) {
  const scene = structuredClone(c.scene);
  for (const g of selected) {
    if (c.locks.includes(g) || locks.includes(g) || g === "Timing") continue;
    for (const k of groups[g]) Object.assign(scene, { [k]: take.scene[k] });
  }
  return { ...take, scene };
}
function visual({ volume, title, prompt, ...scene }: Scene) {
  return scene;
}
export function frameKey(
  context: CutContext,
  f: number,
  ratio: string,
  renderer: string,
) {
  const shot = context.clips[context.index];
  if (shot.media) return null;
  const cut = bridge(context, f);
  const neighbor =
    cut?.next && cut.mode !== "Hidden"
      ? [cut.next.start, visual(cut.next.scene)]
      : null;
  return JSON.stringify([
    ratio,
    renderer,
    f,
    shot.scene.motionBlur ? shot.start : null,
    visual(shot.scene),
    cut?.mode,
    cut?.weight,
    cut?.color,
    neighbor,
  ]);
}
export class FrameCache {
  private entries = new Map<string, string>();
  private bytes = 0;
  constructor(private limit = 128 * 1024 * 1024) {}
  get(key: string | null) {
    return key === null ? undefined : this.entries.get(key);
  }
  put(key: string | null, data: string) {
    if (key === null || this.entries.has(key)) return;
    const cost = (key.length + data.length) * 2;
    if (cost > this.limit) return;
    while (this.bytes + cost > this.limit) {
      const [k, v] = this.entries.entries().next().value!;
      this.bytes -= 2 * (k.length + v.length);
      this.entries.delete(k);
    }
    this.entries.set(key, data);
    this.bytes += cost;
  }
}
