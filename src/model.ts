import { z } from "zod";
import { capture, publish } from "./assets";
export const id = () => crypto.randomUUID();
export const sizes = {
  "16:9": [1920, 1080],
  "9:16": [1080, 1920],
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  "21:9": [2520, 1080],
  "4K": [3840, 2160],
} as const;
export const ratios = z.enum(Object.keys(sizes) as [keyof typeof sizes]);
const color = z.string().regex(/^#[a-f0-9]{6}$/i);
export const schema = z.strictObject({
  title: z.string().max(80),
  script: z.string(),
  prompt: z.string(),
  actor: z.string().min(1).max(48),
  hair: color,
  skin: color,
  coat: color,
  glasses: z.enum(["none", "round", "square"]),
  setting: z.enum(["Observatory", "Forest", "Laboratory", "City"]),
  sky: color,
  prop: z.enum(["Orb", "Flask", "Crystal", "None"]),
  glow: color,
  mood: z.enum(["Curious", "Happy", "Shocked", "Angry"]),
  action: z.enum(["Raise", "Float", "Wave", "Idle"]),
  camera: z.enum(["Push", "Pull", "Pan", "Still"]),
  frames: z.number().int().min(1).max(18000),
  x: z.number().min(-100).max(100),
  zoom: z.number().min(0.6).max(2),
  light: z.number().min(0).max(1),
  volume: z.number().min(0).max(1),
  fade: z.boolean(),
  caption: z.boolean(),
});
export type Scene = z.infer<typeof schema>;
export const defaults: Scene = {
  title: "A new signal",
  prompt: "A curious inventor lifts a mysterious glowing orb.",
  script: "",
  actor: "Mira",
  coat: "#ec6a39",
  skin: "#d48657",
  hair: "#312136",
  glasses: "round",
  sky: "#28306b",
  setting: "Observatory",
  prop: "Orb",
  glow: "#6cfbe1",
  action: "Raise",
  mood: "Curious",
  camera: "Push",
  frames: 240,
  x: 0,
  zoom: 1,
  light: 0.9,
  volume: 0.7,
  fade: false,
  caption: true,
};
export const groups = {
  Character: ["actor", "hair", "skin", "coat", "glasses"],
  Environment: ["setting", "sky", "light"],
  Prop: ["prop", "glow"],
  Performance: ["action", "mood", "x"],
  Camera: ["camera", "zoom", "fade"],
  Story: ["title", "prompt", "script", "caption"],
  Timing: ["frames"],
  Audio: ["volume"],
} satisfies Record<string, (keyof Scene)[]>;
export type Group = keyof typeof groups;
export const profileSchema = z
  .object({
    audience: z.string(),
    language: z.string(),
    voice: z.string(),
    visuals: z.string(),
    rules: z.string(),
  })
  .partial();
export type Profile = z.infer<typeof profileSchema>;
export const protections = z.enum([
  "Character",
  "Environment",
  "Prop",
  "Performance",
  "Camera",
  "Story",
  "Timing",
  "Audio",
  "Script",
  "Sequence",
  "Format",
  "Bible",
  "Catalog",
]);
export type Protection = z.infer<typeof protections>;
export const taskSchema = z.strictObject({
  action: z.enum([
    "script",
    "catalog",
    "shots",
    "edit",
    "format",
    "series",
    "notes",
    "memory",
  ]),
  instruction: z.string().trim().min(1).max(600),
});
export const planSchema = z
  .object({
    goal: z.string(),
    anchor: z.uuid(),
    tasks: z.array(taskSchema).min(1).max(8),
    results: z.array(z.string()).max(8),
  })
  .refine((plan) => plan.results.length <= plan.tasks.length);
export type Plan = z.infer<typeof planSchema>;
export type Media = {
  key: string;
  name: string;
  thumb: string;
  audio: boolean;
};
export type Origin = { asset: string; version: number; global: boolean };
export type Track = {
  key: string;
  name: string;
  at: number;
  volume: number;
  origin?: Origin;
};
export type Snapshot = {
  scene: Scene;
  media?: Media;
  range?: [number, number];
  sound?: { key: string; volume: number };
};
export type Asset = Snapshot & {
  id?: string;
  name: string;
  kind: Group | "Clip" | "Sound";
  tags?: string[];
  description?: string;
  favorite?: boolean;
  archived?: boolean;
  history?: Snapshot[];
};
export type Clip = {
  origins?: Partial<Record<Group | "Clip", Origin>>;
  memory?: string;
  media?: Media;
  id: string;
  scene: Scene;
  start: number;
  end: number;
  locks: Group[];
  versions: { scene: Scene; start: number; end: number; note: string }[];
  notes: string[];
};
export type Timeline = {
  memory?: string;
  plan?: Plan;
  tracks?: Track[];
  name: string;
  ratio: keyof typeof sizes;
  clips: Clip[];
  script: string;
};
export type Project = {
  profile?: Profile;
  series?: string;
  locks?: Protection[];
  name: string;
  bible: string;
  timelines: Timeline[];
  assets: Asset[];
  chat: string[];
};
export type Library = {
  projects: Project[];
  global: Asset[];
  creator?: Profile;
};
export function clip(scene: Scene): Clip {
  return {
    id: id(),
    scene,
    start: 0,
    end: scene.frames,
    locks: [],
    versions: [],
    notes: [],
  };
}
export function project(name: string, demo = false): Project {
  const scenes: Scene[] = demo
    ? [
        defaults,
        {
          ...defaults,
          title: "Into the forest",
          setting: "Forest",
          sky: "#134953",
          camera: "Pan",
          prop: "Crystal",
          mood: "Shocked",
          glow: "#ffe08c",
          frames: 120,
        },
        {
          ...defaults,
          title: "Home again",
          setting: "City",
          sky: "#622b56",
          mood: "Happy",
          action: "Wave",
          camera: "Pull",
          frames: 90,
        },
      ]
    : [defaults];
  return {
    name,
    bible: "",
    timelines: [
      {
        name: "Episode 01",
        script: "",
        ratio: "16:9",
        clips: scenes.map(clip),
      },
    ],
    assets: [],
    chat: [],
  };
}
export const length = (c: Clip) => c.end - c.start;
export const total = (clips: Clip[]) =>
  clips.reduce((t, c) => t + length(c), 0);
export function locate(clips: Clip[], frame: number) {
  let offset = 0;
  for (const [index, c] of clips.entries()) {
    if (frame < offset + length(c))
      return { index, c, offset, local: frame - offset + c.start };
    offset += length(c);
  }
  throw Error("Playhead beyond timeline");
}
export function split(clips: Clip[], frame: number) {
  const { index, c, local } = locate(clips, frame);
  if (local === c.start || c.locks.includes("Timing"))
    throw Error("Choose an interior frame of an unlocked clip");
  clips.splice(
    index,
    1,
    { ...c, end: local },
    { ...structuredClone(c), id: id(), start: local },
  );
}
export function revise(
  c: Clip,
  changes: Partial<Scene>,
  note: string,
  range?: [number, number],
) {
  const scene = schema.parse({ ...c.scene, ...changes });
  if (
    c.media &&
    Object.keys(changes).some(
      (k) =>
        k !== "volume" &&
        k !== "title" &&
        scene[k as keyof Scene] !== c.scene[k as keyof Scene],
    )
  )
    throw Error(
      "Imported video supports trim, title and volume. Revise visuals in its source.",
    );
  const [start, end] =
    range ??
    (scene.frames === c.scene.frames ? [c.start, c.end] : [0, scene.frames]);
  for (const group of c.locks)
    if (
      groups[group].some((k) => scene[k] !== c.scene[k]) ||
      (group === "Timing" && (start !== c.start || end !== c.end))
    )
      throw Error(`${group} is locked`);
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end > scene.frames ||
    start >= end
  )
    throw Error("Invalid source in/out range");
  c.versions.push({ scene: c.scene, start: c.start, end: c.end, note });
  Object.assign(c, { scene, start, end });
}
const shot = z.strictObject({
  title: schema.shape.title.optional(),
  prompt: z.string().optional(),
  script: z.string().optional(),
  frames: schema.shape.frames.optional(),
  setting: schema.shape.setting.optional(),
  camera: schema.shape.camera.optional(),
  mood: schema.shape.mood.optional(),
  action: schema.shape.action.optional(),
  prop: schema.shape.prop.optional(),
});
export const proposal = z.strictObject({
  message: z.string(),
  plan: z.array(taskSchema).min(1).max(8).optional(),
  remember: z
    .array(
      z.strictObject({
        scope: z.enum(["project", "series", "timeline", "clip"]),
        decision: z.string().trim().min(1).max(1000),
      }),
    )
    .min(1)
    .max(10)
    .optional(),
  tools: z
    .array(
      z.discriminatedUnion("tool", [
        z.strictObject({
          tool: z.literal("clip.revise"),
          index: z.int().nonnegative(),
          changes: schema.partial(),
        }),
        z.strictObject({
          tool: z.literal("clip.append"),
          scene: schema.partial(),
        }),
        z.strictObject({ tool: z.literal("timeline.format"), ratio: ratios }),
        z.strictObject({
          tool: z.enum(["catalog.use", "catalog.version"]),
          asset: z.int().nonnegative(),
          index: z.int().nonnegative(),
        }),
        z.strictObject({
          tool: z.literal("clip.note"),
          index: z.int().nonnegative(),
          frame: z.int().nonnegative(),
          text: z.string().min(1),
        }),
      ]),
    )
    .max(100)
    .optional(),
  patch: schema.partial().optional(),
  script: z.string().optional(),
  shots: z.array(shot).max(50).optional(),
  assets: z
    .array(
      z.strictObject({
        kind: z.enum(["Character", "Environment", "Prop", "Clip"]),
        name: z.string().min(1),
        look: schema.partial(),
        tags: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
        description: z.string().max(1000).optional(),
      }),
    )
    .max(20)
    .optional(),
  episodes: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        script: z.string(),
        shots: z.array(shot).min(1).max(50),
      }),
    )
    .max(12)
    .optional(),
  edits: z
    .array(
      z.strictObject({
        operation: z.enum(["split", "move", "trim", "duplicate", "remove"]),
        index: z.int().min(0),
        to: z.int().min(0).optional(),
        start: z.int().min(0).optional(),
        end: z.int().min(1).optional(),
      }),
    )
    .max(100)
    .optional(),
});
export function apply(
  t: Timeline,
  c: Clip,
  p: z.infer<typeof proposal>,
  note: string,
  project?: Project,
) {
  if (p.plan) {
    if (Object.keys(p).some((k) => k !== "message" && k !== "plan"))
      throw Error("Plans cannot include immediate changes");
    t.plan = { goal: note, anchor: c.id, tasks: p.plan, results: [] };
    return;
  }
  if (p.patch) revise(c, p.patch, note);
  for (const { scope, decision } of p.remember ?? []) {
    const append = (value = "") =>
      [...new Set([...value.split("\n"), decision])].filter(Boolean).join("\n");
    if (scope === "timeline") t.memory = append(t.memory);
    else if (scope === "clip") c.memory = append(c.memory);
    else if (!project) throw Error("Project required for memory");
    else if (scope === "series") project.series = append(project.series);
    else project.bible = append(project.bible);
  }
  if (p.script !== undefined) t.script = p.script;
  for (const shot of p.shots ?? [])
    t.clips.push(clip(schema.parse({ ...c.scene, ...shot })));
  for (const edit of p.edits ?? []) {
    const { operation, index, to, start, end } = edit;
    const target = t.clips[index];
    if (!target) throw Error("Unknown edit index");
    switch (operation) {
      case "move":
        if (to === undefined || to >= t.clips.length)
          throw Error("Invalid destination");
        t.clips.splice(to, 0, ...t.clips.splice(index, 1));
        break;
      case "split":
        if (start === undefined || start <= 0 || start >= length(target))
          throw Error("Invalid split point");
        split(t.clips, total(t.clips.slice(0, index)) + start);
        break;
      case "trim":
        revise(target, {}, note, [start ?? target.start, end ?? target.end]);
        break;
      case "duplicate":
        t.clips.splice(index + 1, 0, { ...structuredClone(target), id: id() });
        break;
      case "remove":
        if (target.locks.length || t.clips.length === 1)
          throw Error("Can't remove a locked or last clip");
        t.clips.splice(index, 1);
        break;
    }
  }
  if (project) {
    for (const a of p.assets ?? [])
      project.assets.push({
        id: id(),
        name: a.name,
        ...(a.tags ? { tags: a.tags } : {}),
        ...(a.description ? { description: a.description } : {}),
        kind: a.kind,
        scene: schema.parse({ ...c.scene, ...a.look }),
      });
    for (const e of p.episodes ?? [])
      project.timelines.push({
        name: e.name,
        ratio: t.ratio,
        script: e.script,
        clips: e.shots.map((s) => clip(schema.parse({ ...c.scene, ...s }))),
      });
  }
  for (const call of p.tools ?? []) {
    if (call.tool === "timeline.format") {
      t.ratio = call.ratio;
      continue;
    }
    if (call.tool === "clip.append") {
      t.clips.push(clip(schema.parse({ ...c.scene, ...call.scene })));
      continue;
    }
    const target = t.clips[call.index];
    if (!target) throw Error(`Unknown shot ${call.index}`);
    if (call.tool === "clip.revise") revise(target, call.changes, note);
    if (call.tool === "clip.note") {
      if (call.frame >= length(target)) throw Error("Note outside shot");
      target.notes.push(`F${target.start + call.frame} · ${call.text}`);
    }
    if (call.tool === "catalog.use" || call.tool === "catalog.version") {
      const a = project?.assets[call.asset];
      if (!a) throw Error("Unknown catalog asset");
      if (call.tool === "catalog.version") publish(a, capture(target, a.kind));
      else
        placeAsset(
          t,
          call.index,
          a,
          false,
          total(t.clips.slice(0, call.index)),
          call.index + 1,
          note,
        );
    }
  }
}
export function placeAsset(
  t: Timeline,
  index: number,
  a: Asset,
  global: boolean,
  at: number,
  insert: number,
  note: string,
) {
  if (a.archived) throw Error("Unarchive the asset before using it");
  const origin = a.id
    ? { asset: a.id, version: (a.history?.length ?? 0) + 1, global }
    : undefined;
  if (a.kind === "Sound") {
    if (!a.sound) throw Error("Missing audio source");
    (t.tracks ??= []).push({ ...a.sound, name: a.name, at, origin });
  } else if (a.kind === "Clip") {
    t.clips.splice(insert, 0, {
      ...clip(structuredClone(a.scene)),
      media: a.media,
      start: a.range?.[0] ?? 0,
      end: a.range?.[1] ?? a.scene.frames,
      origins: origin ? { Clip: origin } : undefined,
    });
  } else {
    const target = t.clips[index];
    revise(
      target,
      Object.fromEntries(groups[a.kind].map((k) => [k, a.scene[k]])),
      note,
    );
    if (origin) (target.origins ??= {})[a.kind] = origin;
  }
}
export function check(t: Timeline) {
  const issues: { frame: number; message: string }[] = [];
  let frame = 0;
  for (const c of t.clips) {
    const s = c.scene;
    const flag = (message: string) => issues.push({ frame, message });
    if (length(c) < 6) flag("Very short cut — inspect readability");
    if (s.caption && s.script.length > length(c) * 0.65)
      flag("Caption may read too quickly");
    if (s.zoom > 1.35 || Math.abs(s.x) > 60)
      flag("Inspect framing near the edge");
    if (s.action === "Raise" && s.prop === "None")
      flag("Raised hand has no prop");
    frame += length(c);
  }
  return issues;
}
