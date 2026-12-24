import { z } from "zod";
import { capture, matches, usage, version, publish } from "./assets";
import { audioBinding, resolveBinding } from "./audioBindings";
import { boardsSchema, panels } from "./boards";
import { execute, enforce } from "./creative";
import { graphic } from "./engine/graphics";
import { spaceSchema } from "./engine/space";
import { generate } from "./generate";
import {
  applyItem,
  parseItemReply,
  restoreItem,
  versionsOf,
} from "./itemEdits";
import {
  castClip,
  check,
  clip,
  defaults,
  id,
  placeAsset,
  profileSchema,
  proposal,
  ratios,
  revise,
  setClipAudio,
  schema,
  total,
  type Library,
  type Timeline,
} from "./model";
import { timelineSchema } from "./pack";
import { spaceQA } from "./spaceQA";
import type { LiveCall } from "./liveTools";

export function describe(type: string, field?: string) {
  const spec = {
    scene: schema,
    proposal,
    timeline: timelineSchema,
    board: boardsSchema,
    graphic,
    space: spaceSchema,
  }[type];
  if (!spec) throw Error("Unknown schema");
  if (field && !Object.hasOwn(schema.shape, field))
    throw Error("Unknown scene field");
  return z.toJSONSchema(
    field ? schema.shape[field as keyof typeof schema.shape] : spec,
    { reused: "ref" },
  );
}
function at<T>(list: T[], i: number | undefined, label: string) {
  if (i === undefined || !list[i]) throw Error(`Unknown ${label} index`);
  return list[i];
}
function summary(t: Timeline, index: number) {
  return {
    index,
    name: t.name,
    ratio: t.ratio,
    frames: total(t.clips),
    clips: t.clips.length,
    tracks: t.tracks?.length ?? 0,
  };
}
export function projectTool(
  call: LiveCall,
  library: Library,
  index: number,
  selected: number,
  selectedClip: number,
) {
  const args = call.args;
  if (!("project" in args) || args.project !== index)
    throw Error("Wrong project");
  const p = at(library.projects, index, "project"),
    ti = "timeline" in args ? (args.timeline ?? selected) : selected;
  const t = at(p.timelines, ti, "timeline");
  const ci =
    "clip" in args ? (args.clip ?? (ti === selected ? selectedClip : 0)) : 0;
  const shot = () => at(t.clips, ci, "clip");
  const global = "global" in args && !!args.global;
  const catalog = global ? library.global : p.assets;
  const asset = () =>
    at(catalog, "asset" in args ? args.asset : undefined, "asset");
  const item = () => {
    if (
      ("asset" in args && args.asset !== undefined) ===
      ("clip" in args && args.clip !== undefined)
    )
      throw Error("Specify exactly one clip or asset");
    return "asset" in args && args.asset !== undefined ? asset() : shot();
  };
  const note = "MCP · " + call.name;
  const { name, args: a } = call;
  switch (name) {
    case "link_audio_voice": {
      if (a.asset === undefined) p.narratorVoice = a.voice ?? undefined;
      else {
        const actor = asset();
        if (actor.kind !== "Character") throw Error("Choose a character");
        publish(actor, { ...actor, audioVoice: a.voice ?? undefined }, note);
      }
      break;
    }
    case "list_audio_events": {
      const c = shot(),
        start = total(t.clips.slice(0, ci));
      return {
        start,
        events:
          c.audioBindings?.map((b) => ({
            ...b,
            window: resolveBinding(c, b) ?? null,
          })) ?? [],
        cues:
          t.cues?.filter(
            (q) => q.at >= start && q.at < start + c.end - c.start,
          ) ?? [],
        narrator: p.narratorVoice,
      };
    }
    case "assign_sound": {
      const v = item(),
        s = at(p.assets, a.sound, "sound");
      if (!s.sound || s.archived) throw Error("Choose an active Sound asset");
      const speech = a.role === "Dialogue" || a.role === "Narration";
      if (
        "kind" in v &&
        (speech || v.kind === "Character" || v.kind === "Sound")
      )
        throw Error("Use a clip for speech or a playable preset for effects.");
      const trigger = a.trigger ?? "Start";
      if (speech && trigger !== "Start")
        throw Error("Speech uses a timed slot");
      const b = audioBinding.parse({
        key: s.sound.key,
        name: s.name,
        role: a.role,
        trigger,
        loop: a.loop ?? false,
        offset:
          (a.offset ?? 0) + ("start" in v && trigger === "Start" ? v.start : 0),
        frames: a.frames,
        volume: a.volume ?? s.sound.volume,
        speaker: a.speaker,
        line: a.line,
      });
      const list = [...(v.audioBindings ?? []), b];
      if (list.length > 128) throw Error("Too many audio cues");
      if ("kind" in v) publish(v, { ...v, audioBindings: list }, note);
      else setClipAudio(v, list);
      break;
    }
    case "inspect_project":
      return {
        name: p.name,
        brief: p.bible,
        series: p.series,
        profile: p.profile,
        locks: p.locks ?? [],
        timelines: p.timelines.map(summary),
        assets: p.assets.length,
        globalAssets: library.global.length,
      };
    case "inspect_timeline":
      return {
        ...t,
        ...summary(t, ti),
        clips: t.clips.map((c, i) => ({
          index: i,
          id: c.id,
          title: c.scene.title,
          actor: c.scene.actor,
          start: c.start,
          end: c.end,
          locks: c.locks,
        })),
      };
    case "inspect_clip": {
      const { versions, conversation, media, ...c } = shot();
      return {
        ...c,
        media: media?.name,
        version: versions.length + 1,
        messages: conversation?.length ?? 0,
      };
    }
    case "list_assets":
      return {
        assets: [false, true].flatMap((global) =>
          (global ? library.global : p.assets).flatMap((v, i) =>
            matches(v, a.search ?? "")
              ? [
                  {
                    index: i,
                    global,
                    name: v.name,
                    id: v.id,
                    kind: v.kind,
                    version: version(v),
                    archived: !!v.archived,
                  },
                ]
              : [],
          ),
        ),
      };
    case "inspect_asset": {
      const { history, conversation, media, ...v } = asset();
      return {
        ...v,
        version: version(v),
        messages: conversation?.length ?? 0,
        media: media?.name,
        uses: usage(library, index).get(`${global}:${v.id}`) ?? [],
      };
    }
    case "item_history": {
      const v = item();
      return {
        conversation: v.conversation ?? [],
        versions: versionsOf(v).map((r, i) => ({
          version: i + 1,
          note: r.note,
          title: r.scene.title,
          frames: r.scene.frames,
        })),
        current: versionsOf(v).length + 1,
        redo: v.redoItems?.length ?? 0,
      };
    }
    case "quality_check":
      return { issues: check(t), spatial: a.spatial ? spaceQA(t) : undefined };
    case "update_project": {
      if (a.name) p.name = a.name;
      if (a.bible !== undefined) p.bible = a.bible;
      if (a.series !== undefined) p.series = a.series;
      if (a.profile) p.profile = profileSchema.strict().parse(a.profile);
      break;
    }
    case "create_timeline":
      p.timelines.push({
        name: a.name,
        ratio: ratios.parse(a.ratio ?? t.ratio),
        script: "",
        clips: [],
      });
      break;
    case "set_script":
      t.script = a.script;
      break;
    case "draft_storyboard":
      t.board = panels(t, p.assets);
      break;
    case "update_timeline": {
      const patch = timelineSchema
        .pick({
          name: true,
          ratio: true,
          script: true,
          memory: true,
          board: true,
          captions: true,
          graphics: true,
          video: true,
          tracks: true,
          master: true,
          director: true,
          cues: true,
          comedy: true,
        })
        .partial()
        .strict()
        .parse(a.changes);
      Object.assign(t, patch);
      break;
    }
    case "append_clip": {
      if (!a.scene && !a.prompt) throw Error("Supply scene or prompt");
      const generated = a.prompt
        ? generate(a.prompt, t, p.assets).shot
        : undefined;
      const base = generated?.scene ?? {
        ...defaults,
        prop: "None",
        action: "Idle",
        prompt: "",
      };
      const scene = schema.parse({ ...base, ...a.scene });
      const next = castClip(
        scene,
        p.assets,
        a.scene?.actor ? scene.actor : undefined,
      );
      if (generated?.origins)
        next.origins = { ...generated.origins, ...next.origins };
      if (generated?.audioBindings)
        next.audioBindings = generated.audioBindings;
      t.clips.push(next);
      break;
    }
    case "update_clip":
      revise(shot(), schema.partial().parse(a.changes), a.note ?? note);
      break;
    case "apply_edits":
    case "edit_sequence":
    case "add_note": {
      const change = proposal.parse(
        name === "apply_edits"
          ? { message: note, ...a.proposal }
          : name === "edit_sequence"
            ? { message: note, edits: a.edits }
            : {
                message: note,
                tools: [
                  {
                    tool: "clip.note",
                    index: ci,
                    frame: a.frame,
                    text: a.text,
                  },
                ],
              },
      );
      if (
        change.assets?.some((x) => x.kind === "Character") ||
        change.tools?.some(
          (x) =>
            x.tool === "catalog.version" &&
            p.assets[x.asset]?.kind === "Character",
        )
      )
        throw Error("Use propose_character for character publication");
      execute(
        p,
        ti,
        ci,
        change,
        name === "apply_edits" ? (a.note ?? note) : note,
      );
      break;
    }
    case "create_asset": {
      if (a.clip !== undefined && a.scene)
        throw Error("Choose either a clip or scene");
      const source = a.scene
        ? clip(schema.parse({ ...defaults, ...a.scene }))
        : shot();
      catalog.push({
        ...capture(source, a.kind),
        name: a.name,
        kind: a.kind,
        id: id(),
      });
      break;
    }
    case "update_asset": {
      const v = asset();
      if (v.kind === "Character" && a.changes)
        throw Error("Use propose_character");
      applyItem(
        v,
        parseItemReply({ message: note, patch: a.changes, details: a.details }),
        note,
      );
      break;
    }
    case "place_asset": {
      const v = asset();
      if (!v.sound && v.kind !== "Clip") shot();
      placeAsset(t, ci, v, global, a.frame ?? 0, t.clips.length, note);
      break;
    }
    case "restore_item":
      restoreItem(
        item(),
        typeof a.action === "number" ? a.action - 1 : a.action,
      );
      break;
    default:
      throw Error(`Unsupported editor tool: ${name}`);
  }
  return {
    project: index,
    timeline: summary(t, ti),
    timelines: p.timelines.length,
    assets: catalog.length,
    boards: t.board?.length ?? 0,
  };
}
export const reads = new Set([
  "list_audio_events",
  "inspect_project",
  "inspect_timeline",
  "inspect_clip",
  "list_assets",
  "inspect_asset",
  "item_history",
  "quality_check",
]);
export function mutateProject(
  call: LiveCall,
  lib: Library,
  pi: number,
  ti: number,
  ci: number,
) {
  const before = structuredClone(lib.projects[pi]);
  const result = projectTool(call, lib, pi, ti, ci);
  enforce(before, lib.projects[pi]);
  return result;
}
