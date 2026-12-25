import { z } from "zod";
import {
  blankProject,
  clip,
  defaults,
  id,
  schema,
  type Project,
  type Profile,
  type Scene,
} from "./model";
import {
  castList,
  outline,
  type Build,
  type DraftAudio,
  type AudioTask,
} from "./buildState";
import { artDirector, directionRules } from "./artDirection";
import { reviewDirection } from "./setup";

export const session = id();
export function beginBuild(
  idea: string,
  assisted: boolean,
  audio: DraftAudio = "Full",
) {
  const title =
    idea.match(/^Create a \d+-second (.+?) video in /i)?.[1] ??
    idea.split("\n")[0].slice(0, 64);
  const p = blankProject(title);
  p.bible = idea;
  p.chat = [idea];
  p.build = {
    idea,
    audio,
    assisted,
    id: id(),
    version: 0,
    stage: "script",
    status: "queued",
    started: Date.now(),
    session,
    shotTimes: [],
  };
  return p;
}
const direction = schema
  .pick({
    camera: true,
    cameraMove: true,
    moveAmount: true,
    framing: true,
    gesture: true,
    gait: true,
    attention: true,
    lightRig: true,
    action: true,
    mood: true,
    x: true,
    y: true,
    actorScale: true,
    prop: true,
    propX: true,
    propY: true,
    sky: true,
    light: true,
  })
  .partial()
  .required({ camera: true })
  .extend({ layers: z.array(z.unknown()).optional() })
  .strict();
const unique = (names: string[]) => [...new Set(names)];
function exact(names: string[], expected: string[]) {
  if (
    names.length !== expected.length ||
    expected.some((n) => !names.includes(n))
  )
    throw Error(`Use each name exactly once: ${expected.join(", ")}`);
}
export function stageRequest(p: Project, creator?: Profile) {
  const b = p.build!,
    t = p.timelines[0];
  const data = { idea: b.idea, creator };
  const json = (s: z.ZodType) => JSON.stringify(z.toJSONSchema(s));
  const request = (instruction: string, context: unknown) =>
    `You are Video Agent. Stage: ${b.stage}. No tools, files or terminal. Return only JSON. ${instruction}\nCreative data: ${JSON.stringify(context)}`;
  switch (b.stage) {
    case "script":
      return request(
        `Plan only the story, named cast, locations and timed script. ${json(outline)}. At 30 fps match the requested total duration, at most 18000 frames. One visible lead per shot or actor:null for inserts. Use consistent exact names. Give each beat a distinct visible action and a clear payoff. script is spoken text or "" for silence. No artwork. ${
          b.audio && b.audio !== "Off"
            ? `Veenara Sound mode: ${b.audio}. Set silent:true only when the whole project explicitly needs no generated audio in this mode. ${
                b.audio === "Effects"
                  ? ""
                  : "Supply language (Auto for other languages). Write one short spoken turn per speaking shot, no speaker labels or stage directions. Allow at least 15 frames per word. Set narration:true for voiceover, otherwise the visible actor speaks. For each distinct speaker including narrator supply reference on their first speaking shot: an original natural 18-22 word solo audition in their language and distinctive register; this is NOT playback dialogue."
              } ${b.audio === "Speech" ? "" : "Plan nonmusical sound: ambience as an English location sound prompt where audible, effect as an English Foley prompt for a meaningful action with zero-based effectFrame inside the shot. No speech or music in these prompts. Include at least one sound unless explicitly silent."}`
            : ""
        }`,
        data,
      );
    case "cast":
      return request(
        `Design one consistent look per named performer. Return {"cast":[...]}. Schema for cast array: ${json(castList)}. Match actor names exactly.`,
        { ...data, outline: b.outline },
      );
    case "sets":
      return request(
        `Draw each unique location once. Return {"drawings":[{"name":"exact location","art":[]}]} with complete artwork, not shots. ${directionRules}`,
        {
          ...data,
          locations: unique(b.outline!.shots.map((s) => s.location)),
          brief: p.bible,
          ratio: t.ratio,
        },
      );
    case "shots": {
      const s = b.outline!.shots[t.clips.length];
      return request(
        `Direct only this shot. The location and visible lead are already placed. Return {"drawings":[],"shot":{...}}. Shot schema ${json(direction)}. Only supply extra props or moving pieces in drawings and layers. Omit layers when empty. ${directionRules}`,
        {
          ...data,
          brief: p.bible,
          ratio: t.ratio,
          shot: s,
          cast: b.cast,
          previous: t.clips.at(-1)?.scene.prompt,
          location: p.assets.find(
            (a) => a.kind === "Environment" && a.name === s.location,
          )?.scene.world,
        },
      );
    }
    default:
      throw Error("Waiting for approval.");
  }
}
export function finishBuild(p: Project) {
  const { build, ...rest } = p;
  return rest;
}
function startAudio(p: Project): Project {
  const b = p.build!;
  if (!b.recording?.tasks.length) return finishBuild(p);
  return { ...p, build: { ...b, status: "queued", stage: "audio" } };
}
function planAudio(b: Build) {
  if (!b.audio || b.audio === "Off") return;
  if (b.outline!.silent) return;
  const refs = new Map<string, AudioTask>(),
    lines: AudioTask[] = [],
    sounds: AudioTask[] = [];
  for (const [shot, s] of b.outline!.shots.entries()) {
    if (b.audio !== "Effects" && s.script.trim()) {
      const dialogue = s.actor && !s.narration;
      const speaker = dialogue ? s.actor! : "Narrator";
      if (dialogue && speaker === "Narrator")
        throw Error("Use a distinct name for the on-screen performer.");
      if (!refs.has(speaker)) {
        if (!s.reference || s.reference.length < 24)
          throw Error(
            `Supply a 6–10 second reference sentence for ${speaker}.`,
          );
        const seed = ((parseInt(b.id.slice(0, 7), 16) + shot) % 1000000) + 1;
        refs.set(speaker, {
          kind: "Reference",
          speaker,
          shot,
          seed,
          text: s.reference,
          offset: 0,
        });
      }
      lines.push({
        kind: dialogue ? "Dialogue" : "Narration",
        speaker,
        shot,
        seed: refs.get(speaker)!.seed,
        text: s.script.trim(),
        offset: 0,
      });
    }
    if (b.audio !== "Speech") {
      if (s.ambience)
        sounds.push({ kind: "Ambience", shot, text: s.ambience, offset: 0 });
      if (s.effect) {
        if ((s.effectFrame ?? 0) >= s.frames)
          throw Error(`Effect outside shot ${shot + 1}`);
        sounds.push({
          kind: "Effect",
          shot,
          text: s.effect,
          offset: s.effectFrame ?? 0,
        });
      }
    }
  }
  if (!lines.length && !sounds.length)
    throw Error(
      "Supply the requested audio cues or mark the intentionally silent project with silent:true.",
    );
  return { tasks: [...refs.values(), ...lines, ...sounds], cursor: 0 };
}
export function approveBuild(p: Project): Project {
  const b = p.build!;
  if (b.status !== "waiting") throw Error("No pending review.");
  if (b.stage === "review") return startAudio(p);
  if (b.stage !== "approval") throw Error("No proposed cast.");
  const assets = b.cast!.map((look) => ({
    id: id(),
    name: look.actor,
    kind: "Character" as const,
    scene: characterScene(look),
  }));
  return { ...p, assets, build: { ...b, stage: "sets", status: "queued" } };
}
export function characterScene(look: z.infer<typeof castList>[number]) {
  return schema.parse({
    ...defaults,
    backdrop: "Custom",
    sky: "#334153",
    action: "Idle",
    prop: "None",
    title: look.actor,
    prompt: look.actor,
    castMode: "On screen",
    ...look,
  });
}
export function acceptStage(
  source: Project,
  value: unknown,
  ms: number,
): Project {
  const p = structuredClone(source),
    b = p.build!,
    t = p.timelines[0];
  b.status = "queued";
  switch (b.stage) {
    case "script": {
      const plan = outline.parse(value);
      if (b.requested) {
        plan.name = b.requested.name.slice(0, 100);
        if (b.requested.ratio) plan.ratio = b.requested.ratio;
      }
      b.outline = plan;
      b.recording = planAudio(b);
      p.name = plan.name;
      p.bible = plan.brief;
      t.ratio = plan.ratio;
      t.script = plan.shots.map((s) => s.script).join("\n");
      b.stage = plan.shots.some((s) => s.actor) ? "cast" : "sets";
      break;
    }
    case "cast": {
      const { cast } = z.strictObject({ cast: castList }).parse(value);
      exact(
        cast.map((a) => a.actor),
        unique(b.outline!.shots.flatMap((s) => (s.actor ? [s.actor] : []))),
      );
      b.cast = cast;
      b.stage = "approval";
      b.status = "waiting";
      break;
    }
    case "sets": {
      const { drawings } = z
        .object({
          drawings: z.array(z.object({ name: z.string(), art: z.unknown() })),
        })
        .parse(value);
      exact(
        drawings.map((a) => a.name),
        unique(b.outline!.shots.map((s) => s.location)),
      );
      const place = artDirector(drawings);
      for (const { name } of drawings) {
        const scene = schema.parse(
          place({
            ...defaults,
            title: name,
            prompt: name,
            action: "Idle",
            prop: "None",
            castMode: "Off screen",
            layers: [{ name, depth: -5 }],
          }),
        );
        p.assets.push({ id: id(), kind: "Environment", name, scene });
      }
      b.stage = "shots";
      break;
    }
    case "shots": {
      const { drawings, shot } = z
        .strictObject({
          drawings: z.array(z.unknown()).optional(),
          shot: direction,
        })
        .parse(value);
      const beat = b.outline!.shots[t.clips.length];
      const environment = p.assets.find(
        (a) => a.kind === "Environment" && a.name === beat.location,
      )!;
      const look = b.cast?.find((a) => a.actor === beat.actor);
      if (beat.actor && !look) throw Error("Missing approved actor.");
      const layers = artDirector(drawings)(shot) as Partial<Scene>;
      const scene = schema.parse({
        ...defaults,
        prop: "None",
        glasses: "none",
        action: "Idle",
        lightRig: "Studio",
        ...layers,
        ...look,
        castMode: look ? "On screen" : "Off screen",
        backdrop: "Custom",
        world: [...environment.scene.world!, ...(layers.world ?? [])],
        title: beat.title,
        script: beat.script,
        frames: beat.frames,
        prompt: beat.action,
        ...(b.audio ? { volume: 0 } : {}),
        ...(b.audio &&
        b.audio !== "Off" &&
        (beat.narration || b.audio === "Effects")
          ? { lipMode: "Off" }
          : {}),
      });
      t.clips.push(clip(scene));
      b.shotTimes.push(ms);
      if (t.clips.length === b.outline!.shots.length) {
        const issues = reviewDirection(p);
        if (issues.length) throw Error(issues.join(" "));
        p.chat.push(`Prepared ${t.clips.length} shots.`);
        if (!b.assisted) return startAudio(p);
        b.stage = "review";
        b.status = "waiting";
      }
      break;
    }
    default:
      throw Error("Approval required.");
  }
  return p;
}
export function buildProgress(b: Build) {
  const count = b.outline?.shots.length ?? 0,
    done = b.shotTimes.length;
  const cast = b.outline?.shots.some((s) => s.actor) ? 1 : 0;
  const r = b.recording,
    task = r?.tasks[r.cursor];
  const step = {
    script: 1,
    cast: 2,
    approval: 2,
    sets: 2 + cast,
    shots: 3 + cast + done,
    review: 3 + cast + count,
    audio: 3 + cast + count + (r?.cursor ?? 0),
  }[b.stage];
  const label = {
    script: "Writing script & shot plan",
    cast: "Designing characters",
    approval: "Review characters",
    sets: "Drawing locations",
    shots: `Staging shot ${done + 1} of ${count}`,
    review: "Review storyboard",
    audio: `Audio ${1 + (r?.cursor ?? 0)}/${r?.tasks.length} · ${task?.kind} · ${task?.speaker ?? `Shot ${(task?.shot ?? 0) + 1}`}${r?.job ? ` · ${r.method} #${r.job}${r.pending ? " · Check Veenara Sound approval" : ""}` : ""}`,
  }[b.stage];
  return { step, max: 3 + cast + count + (r?.tasks.length ?? 0), label };
}
