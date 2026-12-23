import { length, total, type Clip, type Timeline } from "./model";
export function windowed(clips: Clip[], index: number) {
  const first = Math.max(0, Math.min(index - 32, clips.length - 65));
  const items = clips
    .slice(first, first + 65)
    .map((a, j) => ({ a, i: first + j }));
  const before = total(clips.slice(0, first)),
    after = total(clips.slice(first + items.length));
  return { items, before, after, first, last: first + items.length - 1 };
}
export function chapters(all: Timeline[], order: number[]) {
  const list = order.map((i) => all[i]);
  if (
    list.length < 2 ||
    list.length > 64 ||
    list.some((t) => !t || t.ratio !== list[0].ratio)
  )
    throw Error("Select 2–64 chapters with matching dimensions.");
  let frames = 0;
  return list.map((t) => {
    const start = frames,
      count = total(t.clips);
    if (count > 18000 || !count)
      throw Error("Each chapter must be 1–18000 frames.");
    frames += count;
    return { t, start, count };
  });
}
