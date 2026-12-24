import type { Asset, Clip, Library, Snapshot, Origin } from "./model";

export function capture(c: Clip, kind: Asset["kind"]): Snapshot {
  if (kind === "Sound" || (c.media && kind !== "Clip"))
    throw Error("Choose an animated shot for this preset.");
  return structuredClone({
    scene: c.scene,
    ...(kind === "Clip" && c.audioBindings
      ? { audioBindings: c.audioBindings }
      : {}),
    media: c.media,
    range: [c.start, c.end] as [number, number],
  });
}
export function version(a: Asset) {
  return (a.history?.length ?? 0) + 1;
}
export function publish(a: Asset, next: Snapshot, note = "Publish version") {
  if (a.archived) throw Error("Unarchive before publishing");
  if (
    !!next.sound !== (a.kind === "Sound") ||
    (next.media && a.kind !== "Clip")
  )
    throw Error("Incompatible asset source");
  const { scene, media, range, sound } = a;
  a.undoItems?.push(a.history?.length ?? 0);
  delete a.redoItems;
  (a.history ??= []).push(
    structuredClone({
      scene,
      media,
      range,
      sound,
      audioBindings: a.audioBindings,
      audioVoice: a.audioVoice,
      note,
      details: { name: a.name, tags: a.tags, description: a.description },
    }),
  );
  Object.assign(
    a,
    structuredClone({
      scene: next.scene,
      media: next.media,
      range: next.range,
      sound: next.sound,
      audioBindings:
        "audioBindings" in next ? next.audioBindings : a.audioBindings,
      audioVoice: "audioVoice" in next ? next.audioVoice : a.audioVoice,
    }),
  );
}
export function fork(a: Asset, name: string): Asset {
  const { conversation, ...source } = a;
  return {
    ...structuredClone(source),
    id: crypto.randomUUID(),
    name,
    archived: false,
  };
}
export function matches(a: Asset, query: string) {
  const text = [a.name, a.kind, a.description, ...(a.tags ?? []), a.media?.name]
    .join(" ")
    .toLowerCase();
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export type Use = {
  pi: number;
  ti: number;
  at: number;
  version: number;
  title: string;
};
export function usage(l: Library, project: number) {
  const result = new Map<string, Use[]>();
  l.projects.forEach((p, pi) =>
    p.timelines.forEach((t, ti) => {
      function add(o: Origin | undefined, at: number, title: string) {
        if (!o || (!o.global && pi !== project)) return;
        const key = `${o.global}:${o.asset}`;
        const list = result.get(key) ?? [];
        list.push({ pi, ti, at, title, version: o.version });
        result.set(key, list);
      }
      let at = 0;
      for (const c of t.clips) {
        for (const o of Object.values(c.origins ?? {}))
          add(o, at, c.scene.title);
        at += c.end - c.start;
      }
      for (const a of t.tracks ?? []) add(a.origin, a.at, a.name);
    }),
  );
  return result;
}
