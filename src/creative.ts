import {
  groups,
  fieldChanged,
  type Project,
  type Library,
  type Profile,
  type Timeline,
  type Group,
  type Clip,
  type Plan,
  apply,
  check,
  proposal,
  clip,
  defaults,
} from "./model";
import type { z } from "zod";
import { selectedIdea } from "./planning";
import { verify } from "./research";
import { linkedBrief } from "./series";

export const fields: Record<keyof Profile, string> = {
  audience: "Audience",
  language: "Language",
  voice: "Voice & tone",
  visuals: "Visual direction",
  rules: "Standing rules",
};
export function effective(
  creator: Profile = {},
  profile: Profile = {},
): Profile {
  const result = { ...creator };
  for (const key of Object.keys(fields) as (keyof Profile)[]) {
    if (profile[key]?.trim()) result[key] = profile[key];
  }
  return result;
}
export function context(l: Library, pi: number, ti: number, index: number) {
  const p = l.projects[pi],
    t = p.timelines[ti],
    c = t.clips[index];
  return {
    creative: {
      preferences: effective(l.creator, p.profile),
      project: p.name,
      idea: selectedIdea(p.planning),
      claims: p.planning?.research?.claims.slice(0, 30).map((c) => ({
        claim: c.text,
        status: verify(c, p.planning!.research!.sources),
      })),
      series: p.series,
      episode: linkedBrief(p.planning?.seriesPlan, ti),
      bible: p.bible,
      timeline: t.memory,
      clip: c?.memory,
      projectLocks: p.locks ?? [],
      continuity: t.clips.map((a, i) => ({
        index: i,
        actor: a.scene.actor,
        setting: a.scene.setting,
        prop: a.scene.prop,
        memory: a.memory,
        imported: !!a.media,
      })),
    },
  };
}
function different(a: unknown, b: unknown) {
  return JSON.stringify(a) !== JSON.stringify(b);
}
function order(t: Timeline) {
  return t.clips.map((c) => c.id);
}
function changed(c: Clip, next: Clip, g: Group) {
  return (
    groups[g].some((k) => fieldChanged(c.scene, next.scene, k)) ||
    (g === "Camera" && different(c.keys, next.keys)) ||
    (g === "Timing" && different(c.timeMap, next.timeMap)) ||
    (g === "Lighting" && different(c.grade, next.grade)) ||
    (g === "Timing" && (c.start !== next.start || c.end !== next.end))
  );
}
// Compare committed values, not the requested command: catches indirect edits from
// restores, catalog application, multi-step proposals and drag/drop alike.
export function enforce(before: Project, after: Project) {
  const locks = before.locks ?? [];
  function deny(key: string): never {
    throw Error(`${key} is locked. Unlock it before changing this project.`);
  }
  if (
    locks.includes("Bible") &&
    different(
      [before.bible, before.profile, before.series, before.planning],
      [after.bible, after.profile, after.series, after.planning],
    )
  )
    deny("Bible");
  if (
    locks.includes("Catalog") &&
    (different(before.assets, after.assets) ||
      different(before.templates, after.templates))
  )
    deny("Catalog");
  if (
    locks.includes("Audio") &&
    (before.narratorVoice !== after.narratorVoice ||
      different(
        before.assets
          .map((a) => [a.id, a.audioVoice, a.audioBindings, a.sound])
          .filter((a) => a.slice(1).some(Boolean)),
        after.assets
          .map((a) => [a.id, a.audioVoice, a.audioBindings, a.sound])
          .filter((a) => a.slice(1).some(Boolean)),
      ) ||
      different(before.voices, after.voices) ||
      different(before.music, after.music))
  )
    deny("Audio");
  if (
    locks.includes("Sequence") &&
    before.timelines.length !== after.timelines.length
  )
    deny("Sequence");
  before.timelines.forEach((t, i) => {
    const next = after.timelines[i];
    if (
      (locks.includes("Story") ||
        locks.includes("Script") ||
        t.clips.some((c) => c.locks.includes("Story"))) &&
      different(t.captions, next?.captions)
    )
      deny("Captions");
    if (
      (locks.includes("Story") || locks.includes("Sequence")) &&
      different(t.graphics, next?.graphics)
    )
      deny("Graphics");
    if (!next) deny("Timeline");
    if ((locks.includes("Environment") || locks.includes("Sequence")) &&
        different(t.worldVisits, next.worldVisits)) deny("World visits");
    if (
      locks.includes("Script") &&
      (t.script !== next.script || different(t.drafts, next.drafts))
    )
      deny("Script");
    if (locks.includes("Format") && t.ratio !== next.ratio) deny("Format");
    if (
      locks.includes("Audio") &&
      (different(t.tracks, next.tracks) ||
        different(t.comedy, next.comedy) ||
        different(t.master, next.master) ||
        different(t.cues, next.cues) ||
        different(t.director, next.director))
    )
      deny("Audio");
    if (
      locks.includes("Sequence") &&
      (different(order(t), order(next)) ||
        different(t.board, next.board) ||
        different(t.video, next.video))
    )
      deny("Sequence");
    if (locks.includes("Audio") && different(t.video, next.video))
      deny("Audio");
    const byId = new Map(next.clips.map((c) => [c.id, c]));
    if (
      locks.includes("Audio") &&
      different(
        t.clips
          .filter((c) => c.audioBindings?.length)
          .map((c) => [c.id, c.audioBindings]),
        next.clips
          .filter((c) => c.audioBindings?.length)
          .map((c) => [c.id, c.audioBindings]),
      )
    )
      deny("Audio");
    for (const c of t.clips) {
      const current = byId.get(c.id);
      if (
        c.locks.includes("Audio") &&
        different(c.audioBindings, current?.audioBindings)
      )
        deny("Audio");
      for (const g of Object.keys(groups) as Group[]) {
        if (
          (locks.includes(g) || c.locks.includes(g)) &&
          (!current || changed(c, current, g))
        )
          deny(g);
      }
    }
  });
}
export function taskRequest(plan: Plan) {
  const step = plan.tasks[plan.results.length];
  if (!step) throw Error("Plan already complete");
  return {
    goal: plan.goal,
    completed: plan.results,
    step,
    remaining: plan.tasks.slice(plan.results.length + 1),
  };
}
type Action = Plan["tasks"][number]["action"];
export const stepOutputs: Record<Action, string[]> = {
  script: ["script"],
  catalog: ["assets", "catalog.version"],
  shots: ["shots", "clip.append"],
  edit: ["patch", "edits", "clip.revise", "catalog.use"],
  format: ["timeline.format"],
  series: ["episodes"],
  memory: ["remember"],
  notes: ["clip.note"],
};

export function execute(
  p: Project,
  ti: number,
  index: number,
  data: z.infer<typeof proposal>,
  note: string,
  step = false,
) {
  const before = structuredClone(p),
    t = p.timelines[ti],
    c = t.clips[index],
    plan = t.plan;
  if (step && (!c || !plan || plan.anchor !== c.id || data.plan))
    throw Error(
      "Select the plan’s original shot and return one action, not another plan.",
    );
  if (step && plan) {
    const action = taskRequest(plan).step.action;
    const outputs = Object.keys(data).filter(
      (k) => k !== "message" && k !== "tools",
    );
    for (const call of data.tools ?? []) outputs.push(call.tool);
    const invalid = outputs.find((k) => !stepOutputs[action].includes(k));
    if (invalid)
      throw Error(
        `${invalid} is outside the ${action} step. No changes applied.`,
      );
  }
  if (
    !c &&
    (step ||
      Object.keys(data).some(
        (k) => !["message", "script", "assets", "shots"].includes(k),
      ))
  )
    throw Error("Create a shot before requesting clip edits.");
  apply(
    t,
    c ??
      clip({
        ...defaults,
        prop: "None",
        action: "Idle",
        setting: "City",
        prompt: "",
        title: "Untitled",
      }),
    data,
    note,
    p,
  );
  enforce(before, p);
  if (step && plan) {
    const prior = before.timelines[ti];
    const action = taskRequest(plan).step.action;
    const done = {
      script: t.script !== prior.script,
      catalog: different(p.assets, before.assets),
      shots: t.clips.length > prior.clips.length,
      edit:
        different(t.tracks, prior.tracks) ||
        different(
          t.clips.map(({ scene, start, end, id }) => ({
            scene,
            start,
            end,
            id,
          })),
          prior.clips.map(({ scene, start, end, id }) => ({
            scene,
            start,
            end,
            id,
          })),
        ),
      format: t.ratio !== prior.ratio,
      series: p.timelines.length > before.timelines.length,
      memory: different(
        [p.bible, p.series, t.memory, c.memory],
        [before.bible, before.series, prior.memory, prior.clips[index].memory],
      ),
      notes: t.clips.some(
        (a) =>
          a.notes.length >
          (prior.clips.find((b) => b.id === a.id)?.notes.length ?? 0),
      ),
    };
    if (!done[action])
      throw Error(`No ${action} change detected. Step remains pending.`);
    if (!t.clips.some((a) => a.id === plan.anchor))
      throw Error("A plan cannot remove its anchor shot");
    plan.results.push(data.message);
  }
  const priorById = new Map(before.timelines[ti].clips.map((c) => [c.id, c]));
  const count = t.clips.filter((c) => {
    const old = priorById.get(c.id);
    return (
      !old ||
      (
        [
          "Environment",
          "Prop",
          "Character",
          "Performance",
          "Lighting",
          "Camera",
        ] as const
      ).some((g) => changed(old, c, g))
    );
  }).length;
  return `${count} visual updates · ${t.clips.length} shots · ${t.ratio} · ${p.assets.length} assets · ${p.timelines.length} timelines · ${check(t).length} flags`;
}
