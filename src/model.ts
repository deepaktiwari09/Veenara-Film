import { z } from "zod";
import { capture, publish } from "./assets";
export const id = () => crypto.randomUUID();

import {
  schema,
  anatomy,
  cues,
  rig,
  expression,
  motion,
  behavior,
  environments,
  living,
  lighting,
  effects,
  propDesign,
  interactions,
  physics,
  materials,
  lens,
  sizes,
  ratios,
  length,
  total,
  locate,
  type Scene,
} from "./engine/scene";
export { schema, sizes, ratios, length, total, locate, type Scene };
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
  Character: [
    "castMode",
    "actor",
    "hair",
    "skin",
    "coat",
    "glasses",
    ...(Object.keys(anatomy) as (keyof typeof anatomy)[]),
  ],
  Lighting: [...(Object.keys(lighting) as (keyof typeof lighting)[]), "light"],
  Environment: [
    "space",
    "backdrop",
    ...(Object.keys(effects) as (keyof typeof effects)[]),
    ...(Object.keys(living) as (keyof typeof living)[]),
    "world",
    "setting",
    "sky",
    ...(Object.keys(environments) as (keyof typeof environments)[]),
  ],
  Prop: [
    ...(Object.keys(materials) as (keyof typeof materials)[]),
    ...(Object.keys(physics) as (keyof typeof physics)[]),
    "prop",
    "glow",
    "propX",
    "propY",
    "propScale",
    "propAngle",
    ...(Object.keys(propDesign) as (keyof typeof propDesign)[]),
  ],
  Performance: [
    ...(Object.keys(cues) as (keyof typeof cues)[]),
    ...(Object.keys(interactions) as (keyof typeof interactions)[]),
    "action",
    "mood",
    "x",
    "y",
    "actorScale",
    ...(Object.keys(rig) as (keyof typeof rig)[]),
    ...(Object.keys(expression) as (keyof typeof expression)[]),
    ...(Object.keys(motion) as (keyof typeof motion)[]),
    ...(Object.keys(behavior) as (keyof typeof behavior)[]),
  ],
  Camera: [
    "camera",
    "zoom",
    "fade",
    ...(Object.keys(lens) as (keyof typeof lens)[]),
  ],
  Story: ["title", "prompt", "script", "caption"],
  Timing: ["frames", "sourceSpan"],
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
  "Lighting",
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
  automation?: import("./engine/automation").Automation;
  strip?: import("./engine/master").Strip;
  foley?: boolean;
  alignment?: import("./align").Alignment;
  cueId?: string;
  key: string;
  name: string;
  at: number;
  volume: number;
  origin?: Origin;
};
export type Snapshot = {
  audioBindings?: import("./audioBindings").AudioBinding[];
  audioVoice?: number;
  scene: Scene;
  media?: Media;
  range?: [number, number];
  sound?: { key: string; volume: number };
};
export type ItemLog = {
  conversation?: {
    request: string;
    reply: string;
    at: number;
    result: string;
  }[];
  undoItems?: number[];
  redoItems?: number[];
};
export type Asset = Snapshot &
  ItemLog & {
    id?: string;
    name: string;
    kind: Group | "Clip" | "Sound";
    tags?: string[];
    description?: string;
    favorite?: boolean;
    archived?: boolean;
    history?: (Snapshot & {
      details?: Pick<Asset, "name" | "tags" | "description">;
      note?: string;
    })[];
  };
export type Clip = ItemLog & {
  audioBindings?: import("./audioBindings").AudioBinding[];
  grade?: import("./engine/grade").Grade;
  timeMap?: import("./engine/remap").MapPoint[];
  keys?: import("./engine/curves").Key[];
  nested?: number;
  feedback?: import("./feedback").Feedback[];
  takes?: import("./takes").Take[];
  origins?: Partial<Record<Group | "Clip", Origin>>;
  memory?: string;
  media?: Media;
  id: string;
  scene: Scene;
  start: number;
  end: number;
  locks: Group[];
  versions: {
    scene: Scene;
    start: number;
    end: number;
    note: string;
    audioBindings?: Clip["audioBindings"];
  }[];
  notes: string[];
};
export type Timeline = {
  worldVisits?: import("./worldLink").Visit[];
  qualityHistory?: import("./regression").History;
  captions?: import("./engine/captions").Captions;
  graphics?: import("./engine/graphics").Graphic[];
  video?: import("./engine/runtime").VideoLane[];
  master?: import("./engine/master").Master;
  comedy?: import("./engine/comedy").Gag[];
  director?: import("./director").Director;
  cues?: import("./voices").Cue[];
  board?: import("./boards").Panel[];
  drafts?: import("./writing").Draft[];
  memory?: string;
  plan?: Plan;
  tracks?: Track[];
  name: string;
  ratio: keyof typeof sizes;
  clips: Clip[];
  script: string;
};
export type Project = {
  narratorVoice?: number;
  build?: import("./buildState").Build;
  templates?: import("./engine/graphics").Template[];
  music?: import("./music").Song[];
  voices?: import("./voices").Voice[];
  independentLighting?: boolean;
  planning?: import("./planning").Planning;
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
    scene: structuredClone(scene),
    start: 0,
    end: scene.frames,
    locks: [],
    versions: [],
    notes: [],
  };
}
export function blankProject(
  name: string,
  ratio: Timeline["ratio"] = "16:9",
): Project {
  return {
    name,
    independentLighting: true,
    bible: "",
    assets: [],
    chat: [],
    timelines: [{ name: "Episode 01", script: "", ratio, clips: [] }],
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
    independentLighting: true,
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
export function copyClip(c: Clip): Clip {
  const { conversation, ...copy } = structuredClone(c);
  return { ...copy, id: id() };
}
export function split(clips: Clip[], frame: number) {
  const { index, c, local } = locate(clips, frame);
  if (local === c.start || c.locks.includes("Timing"))
    throw Error("Choose an interior frame of an unlocked clip");
  clips.splice(
    index,
    1,
    { ...c, end: local },
    { ...copyClip(c), start: local },
  );
}
export function fieldChanged(a: Scene, b: Scene, k: keyof Scene) {
  if (
    k === "puppet" ||
    k === "castBeats" ||
    k === "partner" ||
    k === "ensemble" ||
    k === "space" ||
    k === "flightKeys"
  )
    return JSON.stringify(a[k]) !== JSON.stringify(b[k]);
  if (k !== "world") return a[k] !== b[k];
  const left = a.world ?? [],
    right = b.world ?? [];
  return (
    left.length !== right.length ||
    left.some((node, i) =>
      Object.keys({ ...node, ...right[i] }).some(
        (key) =>
          node[key as keyof typeof node] !== right[i][key as keyof typeof node],
      ),
    )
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
        fieldChanged(scene, c.scene, k as keyof Scene),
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
      (group === "Camera" &&
        JSON.stringify(scene.space?.camera) !==
          JSON.stringify(c.scene.space?.camera)) ||
      (group === "Story" &&
        JSON.stringify(scene.space?.titles) !==
          JSON.stringify(c.scene.space?.titles)) ||
      (group === "Performance" &&
        scene.space?.ceasefire !== c.scene.space?.ceasefire) ||
      ((group === "Character" || group === "Performance") &&
        JSON.stringify(scene.space?.dragons) !==
          JSON.stringify(c.scene.space?.dragons)) ||
      (group === "Character" &&
        JSON.stringify(scene.space?.groups) !==
          JSON.stringify(c.scene.space?.groups)) ||
      (group === "Lighting" &&
        (["sky", "fog", "moon", "props"] as const).some(
          (k) =>
            JSON.stringify(scene.space?.[k]) !==
            JSON.stringify(c.scene.space?.[k]),
        )) ||
      (group === "Prop" &&
        JSON.stringify(scene.space?.props) !==
          JSON.stringify(c.scene.space?.props)) ||
      (group === "Performance" &&
        JSON.stringify(scene.space?.groups) !==
          JSON.stringify(c.scene.space?.groups)) ||
      (group === "Prop" &&
        JSON.stringify(scene.space?.shots) !==
          JSON.stringify(c.scene.space?.shots)) ||
      (group === "Prop" &&
        JSON.stringify(scene.space?.bodies) !==
          JSON.stringify(c.scene.space?.bodies)) ||
      groups[group].some((k) => fieldChanged(scene, c.scene, k)) ||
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
  c.undoItems?.push(c.versions.length);
  delete c.redoItems;
  c.versions.push({
    scene: c.scene,
    start: c.start,
    end: c.end,
    note,
    ...(c.audioBindings
      ? { audioBindings: structuredClone(c.audioBindings) }
      : {}),
  });
  Object.assign(c, { scene, start, end });
}
export function setClipAudio(
  c: Clip,
  list: NonNullable<Clip["audioBindings"]>,
) {
  if (c.locks.includes("Audio")) throw Error("Clip audio is locked");
  if (list.length > 128) throw Error("Limit each clip to 128 audio cues.");
  revise(c, {}, "Edit clip audio");
  c.audioBindings = list;
}
const shot = schema.partial();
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
export function castClip(scene: Scene, assets: Asset[], actor?: string) {
  const shot = clip(scene);
  if (!actor || scene.castMode === "Off screen") return shot;
  const catalog = assets.filter(
    (a) => a.kind === "Character" && !a.archived && a.scene.puppet,
  );
  let matches = catalog.filter((a) => a.name === actor);
  if (!matches.length) matches = catalog.filter((a) => a.scene.actor === actor);
  if (matches.length > 1)
    throw Error(
      `Multiple characters named ${actor}. Give each asset a unique name.`,
    );
  const source = matches[0];
  if (source) {
    shot.scene = schema.parse({
      ...scene,
      ...Object.fromEntries(groups.Character.map((k) => [k, source.scene[k]])),
      castMode: "On screen",
    });
    if (source.id)
      shot.origins = {
        Character: {
          asset: source.id,
          global: false,
          version: 1 + (source.history?.length ?? 0),
        },
      };
  }
  return shot;
}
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
  function appendShot(shot: Partial<Scene>) {
    return castClip(
      schema.parse({
        ...c.scene,
        ...(shot.actor && shot.actor !== c.scene.actor
          ? { puppet: undefined }
          : {}),
        ...shot,
      }),
      project?.assets ?? [],
      shot.actor,
    );
  }
  for (const shot of p.shots ?? []) t.clips.push(appendShot(shot));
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
        t.clips.splice(index + 1, 0, copyClip(target));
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
        scene: schema.parse(
          a.kind === "Character" && a.look.puppet
            ? {
                ...defaults,
                ...a.look,
                actor: a.look.actor || a.name,
                castMode: "On screen",
                setting: "City",
                action: "Idle",
                prop: "None",
                camera: "Still",
                caption: false,
                prompt: a.description ?? "",
                title: a.name,
              }
            : { ...c.scene, ...a.look },
        ),
      });
    for (const e of p.episodes ?? [])
      project.timelines.push({
        name: e.name,
        ratio: t.ratio,
        script: e.script,
        clips: e.shots.map(appendShot),
      });
  }
  for (const call of p.tools ?? []) {
    if (call.tool === "timeline.format") {
      t.ratio = call.ratio;
      continue;
    }
    if (call.tool === "clip.append") {
      t.clips.push(appendShot(call.scene));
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
      ...(a.audioBindings
        ? { audioBindings: structuredClone(a.audioBindings) }
        : {}),
      media: a.media,
      start: a.range?.[0] ?? 0,
      end: a.range?.[1] ?? a.scene.frames,
      origins: origin ? { Clip: origin } : undefined,
    });
  } else {
    const target = t.clips[index];
    const audioChange =
      a.audioBindings?.length ||
      target.audioBindings?.some((b) => b.source === a.kind);
    if (audioChange && target.locks.includes("Audio"))
      throw Error("Clip audio is locked");
    const bindings = audioChange
      ? [
          ...(target.audioBindings ?? []).filter((b) => b.source !== a.kind),
          ...(a.audioBindings ?? []).map((b) => ({ ...b, source: a.kind })),
        ]
      : undefined;
    if (bindings && bindings.length > 128) throw Error("Too many audio cues");
    revise(
      target,
      Object.fromEntries(groups[a.kind].map((k) => [k, a.scene[k]])),
      note,
    );
    if (bindings) target.audioBindings = bindings;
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
