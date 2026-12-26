import { get, setMany } from "idb-keyval";
import { checkNest } from "./sequences";
import type { Asset, Origin } from "./model";
import { history } from "./regression";
import { automation } from "./engine/automation";
import { grade } from "./engine/grade";
import { captions } from "./engine/captions";
import { graphic, template } from "./engine/graphics";
import { remap } from "./engine/remap";
import { visitSchema } from "./worldLink";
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
import { audioBindings } from "./audioBindings";
const snapshot = z
  .object({
    audioBindings,
    audioVoice: z.int().positive().optional(),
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
const itemLog = {
  conversation: z
    .array(
      z.object({ request: name, reply: name, at: z.number(), result: name }),
    )
    .optional(),
  undoItems: z.array(z.int().nonnegative()).optional(),
  redoItems: z.array(z.int().nonnegative()).optional(),
};
const asset = snapshot
  .safeExtend({
    ...itemLog,
    id: z.uuid().default(id),
    name,
    kind: z.union([group, z.literal("Clip"), z.literal("Sound")]),
    tags: z.array(name).optional(),
    description: name.optional(),
    favorite: z.boolean().optional(),
    archived: z.boolean().optional(),
    history: z
      .array(
        snapshot.safeExtend({
          note: name.optional(),
          details: z
            .object({
              name,
              tags: z.array(name).optional(),
              description: name.optional(),
            })
            .optional(),
        }),
      )
      .optional(),
  })
  .refine((a) =>
    [a, ...(a.history ?? [])].every(
      (v) =>
        (a.kind === "Sound") === !!v.sound && (!v.media || a.kind === "Clip"),
    ),
  );
import { buildSchema } from "./buildState";
const projectData = z.object({
  narratorVoice: z.int().positive().optional(),
  build: buildSchema.optional(),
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
        worldVisits: z.array(visitSchema).optional(),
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
        clips: z.array(
          z
            .object({
              ...range,
              audioBindings,
              ...itemLog,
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
                z
                  .object({ ...range, note: name, audioBindings })
                  .refine(validRange),
              ),
            })
            .refine(validRange),
        ),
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
export const timelineSchema = projectData.shape.timelines.element;
export const librarySchema = z.object({
  creator: profileSchema.optional(),
  projects: z.array(project),
  global: projectData.shape.assets,
});
const header = z.object({
  version: z.literal(1),
  integrity: z.literal("sha256-8MiB").optional(),
  // A portable copy carries the saved creative work, never a runnable job.
  project: project.transform(({ build: _build, ...draft }) => draft),
  files: z.array(
    z.object({
      key: z.uuid(),
      size: frame,
      hashes: z.array(z.string().regex(/^[a-f0-9]{64}$/)).optional(),
      type: z.string().regex(/^(audio|video)\/[a-zA-Z0-9.+-]+$/),
    }),
  ),
});
export function refs(p: Project) {
  return [
    ...(p.voices ?? []).flatMap((v) => (v.sample ? [v.sample] : [])),
    ...(p.music ?? []),
    ...p.assets.flatMap((a) =>
      [a, ...(a.history ?? [])].flatMap<{ key: string }>((v) => [
        ...(v.media ? [v.media] : v.sound ? [v.sound] : []),
        ...(v.audioBindings ?? []),
      ]),
    ),
    ...p.timelines.flatMap((t) => [
      ...(t.tracks ?? []),
      ...(t.video ?? []).flatMap((l) =>
        l.items.flatMap(({ shot }) => (shot.media ? [shot.media] : [])),
      ),
      ...t.clips.flatMap((c) => [
        ...(c.media ? [c.media] : []),
        ...(c.audioBindings ?? []),
        ...c.versions.flatMap((v) => v.audioBindings ?? []),
      ]),
    ]),
  ];
}
export function collect(source: Project, global: Asset[]) {
  const p = structuredClone(source),
    copies = new Map<string, string>();
  function local(o: Origin | undefined) {
    if (!o?.global) return;
    const a = global.find((v) => v.id === o.asset);
    if (!a || o.version > (a.history?.length ?? 0) + 1)
      throw Error(`Missing global asset ${o.asset} v${o.version}`);
    if (!copies.has(o.asset)) {
      const key = id();
      p.assets.push({
        ...structuredClone(a),
        id: key,
        conversation: undefined,
      });
      copies.set(o.asset, key);
    }
    o.asset = copies.get(o.asset)!;
    o.global = false;
  }
  p.timelines.forEach((t, i) => {
    for (const c of t.clips) {
      if (c.nested !== undefined) checkNest(p.timelines, i, c.nested);
      Object.values(c.origins ?? {}).forEach(local);
    }
    t.tracks?.forEach((a) => local(a.origin));
    t.board?.forEach((panel) => local(panel.characterOrigin));
  });
  return p;
}
async function hashes(blob: Blob) {
  const step = 8 * 1024 * 1024,
    parts: string[] = [];
  for (let i = 0; i < blob.size; i += step) {
    const bytes = await blob.slice(i, i + step).arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    parts.push(
      Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join(""),
    );
  }
  return parts;
}
export async function pack(
  p: Project,
  resolve: (key: string) => Promise<Blob | undefined> = (key) => get<Blob>(key),
) {
  const files = [],
    blobs: Blob[] = [];
  for (const key of new Set(refs(p).map((a) => a.key))) {
    const file = await resolve(key);
    if (!file?.size) throw Error("Missing local file " + key);
    files.push({
      key,
      size: file.size,
      type: file.type.split(";")[0],
      hashes: await hashes(file),
    });
    blobs.push(file);
  }
  const bytes = new TextEncoder().encode(
    JSON.stringify(
      header.parse({ version: 1, integrity: "sha256-8MiB", project: p, files }),
    ),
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
export async function inspectPack(file: Blob) {
  if ((await file.slice(0, 4).text()) !== "VAS1")
    throw Error("Not a Studio project");
  let offset =
    8 + new DataView(await file.slice(4, 8).arrayBuffer()).getUint32(0, true);
  if (offset > file.size || offset > 64 * 1024 * 1024 + 8)
    throw Error("Invalid project header");
  const {
    project: p,
    files,
    integrity,
  } = header.parse(JSON.parse(await file.slice(8, offset).text()));
  const mapping = new Map<string, string>(),
    entries: [string, Blob][] = [];
  const required = new Set(refs(p).map((a) => a.key));
  for (const a of files) {
    if (!required.delete(a.key) || !a.size || offset + a.size > file.size)
      throw Error("Invalid or duplicate media entry");
    const key = id();
    mapping.set(a.key, key);
    const blob = file.slice(offset, offset + a.size, a.type);
    if (
      integrity &&
      JSON.stringify(a.hashes) !== JSON.stringify(await hashes(blob))
    )
      throw Error("Media checksum mismatch: " + a.key);
    entries.push([key, blob]);
    offset += a.size;
  }
  if (offset !== file.size) throw Error("Incomplete project media");
  for (const ref of refs(p)) {
    const key = mapping.get(ref.key);
    if (!key) throw Error("Missing packed source");
    ref.key = key;
  }
  p.timelines.forEach((t, i) =>
    t.clips.forEach((c) => {
      if (c.nested !== undefined) checkNest(p.timelines, i, c.nested);
    }),
  );
  return { project: p, entries, integrity };
}
export async function unpack(file: Blob): Promise<Project> {
  const { project: p, entries } = await inspectPack(file);
  if (entries.length) await setMany(entries);
  return p;
}
