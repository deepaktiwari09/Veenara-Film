import { bridge, type CutContext } from "./transition";
import { sourceAt } from "./engine/remap";
import { evaluate } from "./engine/curves";
import { entrance } from "./engine/graphics";
import type { Runtime, layers } from "./engine/runtime";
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
  const cut = bridge(context, context.output ?? f);
  const neighbor =
    cut?.next && cut.mode !== "Hidden"
      ? [sourceAt(cut.next, cut.next.start), visual(cut.next.scene)]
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
    cut?.mode === "Hidden" && !cut.next
      ? context.clips[context.index - 1]?.scene.bridgeEdge
      : null,
    neighbor,
  ]);
}
export function compositionKey(
  t: Runtime,
  index: number,
  output: number,
  frame: number,
  stack: ReturnType<typeof layers>,
  backend: string,
) {
  const c = t.clips[index],
    f = sourceAt(c, output);
  const base = frameKey({ clips: t.clips, index, output }, f, t.ratio, backend);
  if (!base || stack.some((a) => a.shot.media)) return null;
  const caption = t.captions?.lines.find((l) => l.at <= frame && frame < l.end);
  const { lines, ...style } = t.captions ?? { lines: [] };
  return JSON.stringify([
    "composition-v1",
    base,
    c.grade,
    c.keys?.length ? evaluate(c.keys, f) : null,
    stack.map(({ shot, opacity, local, composite }) => [
      visual(shot.scene),
      local,
      evaluate(shot.keys, local),
      opacity,
      shot.grade,
      composite,
    ]),
    t.graphics?.flatMap((g) => {
      const state = entrance(g, frame);
      return state ? [[g, state]] : [];
    }),
    caption ? [style, caption, frame] : null,
  ]);
}
export class FrameCache {
  private entries = new Map<string, string>();
  private bytes = 0;
  constructor(private limit = 128 * 1024 * 1024) {}
  get(key: string | null) {
    if (key === null) return;
    const value = this.entries.get(key);
    if (value) {
      this.entries.delete(key);
      this.entries.set(key, value);
    }
    return value;
  }
  clear() {
    this.entries.clear();
    this.bytes = 0;
  }
  get size() {
    return this.entries.size;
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
