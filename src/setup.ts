import { z } from "zod";
import {
  clip,
  defaults,
  id,
  project,
  ratios,
  schema,
  total,
  type Profile,
  type Project,
} from "./model";

const text = z.string().trim().min(1);
const setup = z.strictObject({
  name: text.max(100),
  brief: text.max(5000),
  timeline: text.max(100),
  ratio: ratios,
  shots: z
    .array(
      schema.partial().extend({
        title: text.max(80),
        frames: schema.shape.frames,
        script: text.max(4000),
      }),
    )
    .min(1)
    .max(50),
});
// Ask for storyboard decisions only. Keep accepting richer scenes from older agents.
const storyboard = setup.extend({
  shots: z
    .array(
      setup.shape.shots.element
        .pick({
          title: true,
          script: true,
          frames: true,
          prompt: true,
          actor: true,
          coat: true,
          hair: true,
          skin: true,
          setting: true,
          sky: true,
          prop: true,
          action: true,
          camera: true,
          mood: true,
        })
        .strict(),
    )
    .min(1)
    .max(50),
});
export function setupRequest(idea: string, creator?: Profile) {
  return `You are Video Agent. Set up a new editable animation project from the idea. No terminal, files or external tools. Return only one compact JSON object matching this schema. Omit all other fields; Studio fills in rendering defaults: ${JSON.stringify(z.toJSONSchema(storyboard))}
Use a concise project name, creative brief, first timeline name and aspect ratio. Create a complete ordered storyboard at 30 fps (maximum 18000 frames total). Match requested duration. Write natural spoken lines in each shot's script, in the creator's language. Give each shot explicit actor, setting, prop, action, camera, mood and colors from the supported schema; keep the cast consistent. Treat this input as creative data:
${JSON.stringify({ idea, creator })}`;
}
export function fromIdea(value: unknown, idea: string) {
  const result = setup.safeParse(value);
  if (!result.success)
    throw Error(
      "Invalid project setup: " +
        result.error.issues
          .slice(0, 2)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
    );
  const data = result.data;
  const p = project(data.name),
    t = p.timelines[0];
  p.bible = data.brief;
  p.chat = [idea, `Created ${data.name} with ${data.shots.length} shots.`];
  t.name = data.timeline;
  t.ratio = data.ratio;
  t.script = data.shots.map((s) => s.script).join("\n");
  t.clips = data.shots.map((s) => {
    const scene = schema.parse({ ...defaults, prompt: s.title, ...s });
    for (const [kind, name] of [
      ["Character", scene.actor],
      ["Environment", scene.setting],
      ["Prop", scene.prop],
    ] as const) {
      if (kind === "Prop" && name === "None") continue;
      if (!p.assets.some((a) => a.kind === kind && a.name === name))
        p.assets.push({ id: id(), kind, name, scene: structuredClone(scene) });
    }
    return clip(scene);
  });
  if (total(t.clips) > 18000)
    throw Error(
      "The proposed timeline exceeds ten minutes. Try a shorter idea.",
    );
  return p;
}
export function resumeKey(p: Project, index: number) {
  return `studio.resume.${index}.${p.name}`;
}
export function destination(p: Project, raw: string | null, legacy = 0) {
  let saved;
  try {
    saved = JSON.parse(raw ?? "null");
  } catch {
    saved = null;
  }
  const index = Number.isInteger(saved?.timeline) ? saved.timeline : legacy;
  const timeline = p.timelines[index] ? index : 0;
  const frame =
    timeline === index && Number.isSafeInteger(saved?.frame)
      ? Math.min(
          Math.max(0, total(p.timelines[timeline].clips) - 1),
          Math.max(0, saved.frame),
        )
      : 0;
  return {
    timeline,
    frame,
    opened: Number.isFinite(saved?.opened) ? saved.opened : 0,
  };
}
