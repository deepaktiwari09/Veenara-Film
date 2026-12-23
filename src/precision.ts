import {
  id,
  length,
  locate,
  revise,
  split,
  total,
  type Timeline,
  type Clip,
} from "./model";
export const tools = [
  "Ripple out",
  "Ripple in",
  "Roll",
  "Slip",
  "Slide",
  "Blade",
  "Insert",
  "Overwrite",
] as const;
export type Tool = (typeof tools)[number];
export function snap(t: Timeline, frame: number, radius: number) {
  let edge = 0;
  const targets = [
    0,
    ...t.clips.map((c) => (edge += length(c))),
    ...(t.tracks ?? []).map((a) => a.at),
    ...(t.cues ?? []).map((a) => a.at),
    ...(t.comedy ?? []).map((a) => a.at),
    ...(t.video ?? []).flatMap((l) =>
      l.items.flatMap((a) => [a.at, a.at + length(a.shot)]),
    ),
  ];
  let best = frame,
    d = radius + 1;
  for (const at of targets)
    if (Math.abs(frame - at) < d) {
      best = at;
      d = Math.abs(frame - at);
    }
  return best;
}
export function precision(
  t: Timeline,
  index: number,
  tool: Tool,
  value: number,
  source: number,
  count: number,
) {
  const clips = structuredClone(t.clips),
    n = total(clips);
  const current = clips[index],
    previous = clips[index - 1],
    next = clips[index + 1];
  if (!Number.isInteger(value) || !current) throw Error("Choose a valid frame");
  function trim(c: Clip, start: number, end: number) {
    revise(c, {}, tool, [start, end]);
  }
  function boundary(at: number) {
    if (at === n) return clips.length;
    const { index, c, local } = locate(clips, at);
    if (local === c.start) return index;
    split(clips, at);
    return index + 1;
  }
  if (tool === "Blade" || tool === "Insert" || tool === "Overwrite") {
    if (value < 0 || value > n) throw Error("Outside the sequence");
    if (tool === "Blade") {
      if (value === n) throw Error("Choose an interior frame");
      split(clips, value);
    } else {
      const copy = structuredClone(clips[source]);
      if (
        !copy ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > length(copy)
      )
        throw Error("Choose a valid source duration");
      copy.id = id();
      if (count !== length(copy)) trim(copy, copy.start, copy.start + count);
      const first = boundary(value);
      const last =
        tool === "Overwrite" ? boundary(Math.min(n, value + count)) : first;
      if (clips.slice(first, last).some((c) => c.locks.length))
        throw Error("Cannot overwrite protected footage");
      clips.splice(first, last - first, copy);
    }
  } else {
    if (!value) throw Error("Choose a non-zero offset");
    switch (tool) {
      case "Ripple out":
        trim(current, current.start, current.end + value);
        break;
      case "Ripple in":
        trim(current, current.start + value, current.end);
        break;
      case "Slip":
        trim(current, current.start + value, current.end + value);
        break;
      case "Roll":
        if (!next) throw Error("Select a shot with a following edit");
        trim(current, current.start, current.end + value);
        trim(next, next.start + value, next.end);
        break;
      case "Slide":
        if (!previous || !next)
          throw Error("Slide requires two neighboring shots");
        if (current.locks.includes("Timing")) throw Error("Timing is locked");
        trim(previous, previous.start, previous.end + value);
        trim(next, next.start + value, next.end);
        break;
    }
  }
  if (total(clips) > 18000) throw Error("Edit exceeds ten minutes");
  return clips;
}
