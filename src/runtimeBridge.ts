import { clip, project, type Timeline } from "./model";
import { validate } from "./engine/runtime";
import { fps } from "./engine/scene";

export function compile(t: Timeline) {
  return validate({
    format: "video-agent.scene",
    version: 1,
    fps,
    ...(t.comedy ? { comedy: t.comedy } : {}),
    ...(t.master ? { master: t.master } : {}),
    ...(t.video ? { video: t.video } : {}),
    ...(t.graphics ? { graphics: t.graphics } : {}),
    ...(t.captions ? { captions: t.captions } : {}),
    name: t.name,
    ratio: t.ratio,
    clips: t.clips.map(
      ({ scene, start, end, media, keys, timeMap, grade, audioBindings }) => ({
        ...(audioBindings ? { audioBindings } : {}),
        ...(grade ? { grade } : {}),
        ...(timeMap ? { timeMap } : {}),
        ...(keys ? { keys } : {}),
        scene,
        start,
        end,
        ...(media ? { media } : {}),
      }),
    ),
    tracks: (t.tracks ?? []).map(
      ({ key, name, at, volume, foley, strip, automation }) => ({
        ...(automation ? { automation } : {}),
        ...(strip ? { strip } : {}),
        ...(foley ? { foley: true } : {}),
        key,
        name,
        at,
        volume,
      }),
    ),
  });
}

export async function importScene(
  value: unknown,
  resolve: (key: string) => Promise<unknown>,
) {
  const t = validate(value);
  const keys = new Set(t.tracks.map((a) => a.key));
  for (const c of t.clips) {
    if (c.media) keys.add(c.media.key);
    for (const a of c.audioBindings ?? []) keys.add(a.key);
  }
  for (const lane of t.video ?? [])
    for (const { shot } of lane.items) if (shot.media) keys.add(shot.media.key);
  for (const key of keys) await resolve(key);
  const p = project(t.name || "Imported scene");
  p.timelines = [
    {
      name: t.name,
      ratio: t.ratio,
      tracks: t.tracks,
      comedy: t.comedy,
      master: t.master,
      video: t.video,
      graphics: t.graphics,
      captions: t.captions,
      script: t.clips.map((c) => c.scene.script).join("\n"),
      clips: t.clips.map((c) => ({ ...clip(c.scene), ...c })),
    },
  ];
  return p;
}
