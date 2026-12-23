import { clip, defaults, id, total, type Timeline, type Media } from "./model";
export function duplicate(t: Timeline, name: string) {
  const next = structuredClone(t);
  next.name = name;
  delete next.plan;
  for (const c of next.clips) c.id = id();
  return next;
}
export function compound(
  t: Timeline,
  first: number,
  last: number,
  name: string,
): Timeline {
  const clips = t.clips.slice(first, last + 1);
  if (
    first < 0 ||
    last <= first ||
    last >= t.clips.length ||
    clips.some((c) => c.locks.length)
  )
    throw Error("Choose at least two consecutive unlocked shots");
  return {
    name,
    clips: structuredClone(clips),
    script: clips.map((c) => c.scene.script).join("\n"),
    ratio: t.ratio,
  };
}
export function checkNest(
  timelines: Timeline[],
  parent: number,
  source: number,
) {
  const active = new Set([parent]),
    done = new Set<number>();
  function visit(i: number) {
    if (active.has(i)) throw Error("Circular sequence reference");
    if (!timelines[i]) throw Error("Missing source sequence");
    if (done.has(i)) return;
    active.add(i);
    for (const c of timelines[i].clips)
      if (c.nested !== undefined) visit(c.nested);
    done.add(i);
    active.delete(i);
  }
  visit(source);
}
export function nest(
  t: Timeline,
  source: Timeline,
  link: number,
  media: Media,
  index: number,
  remove: number,
  refresh: boolean,
) {
  const frames = total(source.clips);
  const c = {
    ...clip({
      ...defaults,
      title: source.name.slice(0, 80),
      frames,
      volume: 1,
    }),
    media,
    nested: link,
  };
  if (refresh) {
    const old = t.clips[index];
    if (old.locks.length)
      throw Error("Unlock the nested clip before refreshing");
    if (old.start >= frames) throw Error("New sequence ends before this trim");
    c.start = old.start;
    c.end = old.end === old.scene.frames ? frames : Math.min(old.end, frames);
    c.scene.volume = old.scene.volume;
    c.notes = old.notes;
    c.feedback = old.feedback;
  }
  const clips = t.clips.slice();
  clips.splice(index, remove, c);
  if (total(clips) > 18000) throw Error("Parent exceeds ten minutes");
  t.clips = clips;
}
