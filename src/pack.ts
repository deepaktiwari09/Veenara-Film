import { get, setMany } from "idb-keyval";
import { history } from "./regression";
import { automation } from "./engine/automation";
import { grade } from "./engine/grade";
import { captions } from "./engine/captions";
import { graphic, template } from "./engine/graphics";
import { remap } from "./engine/remap";
import { curve } from "./engine/curves";
import { videoLane } from "./engine/runtime";
import { gag } from "./engine/comedy";
import { strip, mastering } from "./engine/master";
import { song } from "./music";
import { z } from "zod";
import { planningSchema } from "./planning";
import { draftSchema } from "./writing";
import { boardsSchema } from "./boards";
import { feedbackSchema } from "./feedback";
import { cueSchema, voiceSchema } from "./voices";
import { alignment } from "./align";
import { directorSchema } from "./director";
import {
  schema,
  groups,
  ratios,
  Project,
  id,
  Group,
  profileSchema,
  planSchema,
  protections,
} from "./model";

const name = z.string(),
  frame = z.int().nonnegative(),
  volume = z.number().min(0).max(1);
const media = z.object({
  key: z.uuid(),
  name,
  thumb: z.string().startsWith("data:image/jpeg;base64,"),
  audio: z.boolean(),
});
const range = { scene: schema, start: frame, end: frame };
function validRange(c: {
  start: number;
  end: number;
  scene: { frames: number };
}) {
  return c.start < c.end && c.end <= c.scene.frames;
}
const group = z.enum(Object.keys(groups) as [Group]);
const origin = z.object({
  asset: z.uuid(),
  version: z.int().positive(),
  global: z.boolean(),
});
const snapshot = z
  .object({
    scene: schema,
    media: media.optional(),
    range: z.tuple([frame, frame]).optional(),
    sound: z.object({ key: z.uuid(), volume }).optional(),
  })
  .refine(
    (a) =>
      !a.range ||
      validRange({ scene: a.scene, start: a.range[0], end: a.range[1] }),
  );
const asset = snapshot
  .safeExtend({
    id: z.uuid().default(id),
    name,
    kind: z.union([group, z.literal("Clip"), z.literal("Sound")]),
    tags: z.array(name).optional(),
    description: name.optional(),
    favorite: z.boolean().optional(),
    archived: z.boolean().optional(),
    history: z.array(snapshot).optional(),
  })
  .refine((a) =>
    [a, ...(a.history ?? [])].every(
      (v) =>
        (a.kind === "Sound") === !!v.sound && (!v.media || a.kind === "Clip"),
    ),
  );
const projectData = z.object({
  voices: z.array(voiceSchema).optional(),
  music: z.array(song).optional(),
  templates: z.array(template).optional(),
  independentLighting: z.boolean().optional(),
  planning: planningSchema.optional(),
  profile: profileSchema.optional(),
  locks: z.array(protections).optional(),
  series: name.optional(),
  name,
  bible: name,
  chat: z.array(name),
  assets: z
    .array(asset)
    .refine((list) => new Set(list.map((a) => a.id)).size === list.length),
  timelines: z
    .array(
      z.object({
        name,
        ratio: ratios,
        memory: name.optional(),
        plan: planSchema.optional(),
        script: name,
        drafts: z.array(draftSchema).optional(),
        cues: z.array(cueSchema).optional(),
        director: directorSchema.optional(),
        comedy: z.array(gag).optional(),
        master: mastering.optional(),
        video: z.array(videoLane).optional(),
        graphics: z.array(graphic).optional(),
        captions: captions.optional(),
        qualityHistory: history.optional(),
        board: boardsSchema.optional(),
        tracks: z
          .array(
            z.object({
              name,
              key: z.uuid(),
              at: frame,
              cueId: z.uuid().optional(),
              foley: z.boolean().optional(),
              strip: strip.optional(),
              automation: automation.optional(),
              alignment: alignment.optional(),
              volume,
              origin: origin.optional(),
            }),
          )
          .optional(),
        clips: z
          .array(
            z
              .object({
                ...range,
                nested: z.int().nonnegative().optional(),
                grade: grade.optional(),
                keys: curve.optional(),
                timeMap: remap.optional(),
                takes: z
                  .array(
                    z.object({
                      id: z.uuid(),
                      parent: z.uuid().optional(),
                      name,
                      scene: schema,
                    }),
                  )
                  .optional(),
                origins: z
                  .partialRecord(z.union([group, z.literal("Clip")]), origin)
                  .optional(),
                memory: name.optional(),
                id: z.uuid(),
                media: media.optional(),
                locks: z.array(group),
                notes: z.array(name),
                feedback: z.array(feedbackSchema).optional(),
                versions: z.array(
                  z.object({ ...range, note: name }).refine(validRange),
                ),
              })
              .refine(validRange),
          )
          .min(1),
      }),
    )
    .min(1),
});
const project = projectData.transform((p) => {
  if (!p.independentLighting) {
    if (p.locks?.includes("Environment") && !p.locks.includes("Lighting"))
      p.locks.push("Lighting");
    for (const t of p.timelines)
      for (const c of t.clips) {
        if (c.locks.includes("Environment") && !c.locks.includes("Lighting"))
          c.locks.push("Lighting");
      }
    p.independentLighting = true;
  }
  return p;
});
export const librarySchema = z.object({
  creator: profileSchema.optional(),
  projects: z.array(project).min(1),
  global: projectData.shape.assets,
});
const header = z.object({
  version: z.literal(1),
  project,
  files: z.array(
    z.object({
      key: z.uuid(),
      size: frame,
      type: z.string().regex(/^(audio|video)\/[a-zA-Z0-9.+-]+$/),
    }),
  ),
});
export function refs(p: Project) {
  return [
    ...(p.voices ?? []).flatMap((v) => (v.sample ? [v.sample] : [])),
    ...(p.music ?? []),
    ...p.assets.flatMap((a) =>
      [a, ...(a.history ?? [])].flatMap<{ key: string }>((v) =>
        v.media ? [v.media] : v.sound ? [v.sound] : [],
      ),
    ),
    ...p.timelines.flatMap((t) => [
      ...(t.tracks ?? []),
      ...(t.video ?? []).flatMap((l) =>
        l.items.flatMap(({ shot }) => (shot.media ? [shot.media] : [])),
      ),
      ...t.clips.flatMap((c) => (c.media ? [c.media] : [])),
    ]),
  ];
}
export async function pack(p: Project) {
  const files = [],
    blobs: Blob[] = [];
  for (const key of new Set(refs(p).map((a) => a.key))) {
    const file = await get<Blob>(key);
    if (!file) throw Error("Missing local file " + key);
    files.push({ key, size: file.size, type: file.type });
    blobs.push(file);
  }
  const bytes = new TextEncoder().encode(
    JSON.stringify(header.parse({ version: 1, project: p, files })),
  );
  if (bytes.length > 64 * 1024 * 1024)
    throw Error("Project metadata exceeds 64 MiB");
  const prefix = new Uint8Array(8);
  prefix.set([86, 65, 83, 49]);
  new DataView(prefix.buffer).setUint32(4, bytes.length, true);
  return new Blob([prefix, bytes, ...blobs], {
    type: "application/octet-stream",
  });
}
export async function unpack(file: Blob): Promise<Project> {
  if ((await file.slice(0, 4).text()) !== "VAS1")
    throw Error("Not a Studio project");
  let offset =
    8 + new DataView(await file.slice(4, 8).arrayBuffer()).getUint32(0, true);
  if (offset > file.size || offset > 64 * 1024 * 1024 + 8)
    throw Error("Invalid project header");
  const { project: p, files } = header.parse(
    JSON.parse(await file.slice(8, offset).text()),
  );
  const mapping = new Map<string, string>(),
    entries: [string, Blob][] = [];
  for (const a of files) {
    const key = id();
    mapping.set(a.key, key);
    entries.push([key, file.slice(offset, offset + a.size, a.type)]);
    offset += a.size;
  }
  if (offset !== file.size) throw Error("Incomplete project media");
  for (const ref of refs(p)) {
    const key = mapping.get(ref.key);
    if (!key) throw Error("Missing packed source");
    ref.key = key;
  }
  if (entries.length) await setMany(entries);
  return p;
}
