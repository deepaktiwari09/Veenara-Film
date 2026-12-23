import { z } from "zod";
import { effects } from "./engine/scene";
import { template } from "./engine/graphics";
import {
  defaults,
  groups,
  id,
  schema,
  total,
  type Group,
  type Project,
  type Timeline,
} from "./model";
import { generate } from "./generate";
const name = z.string().trim().min(1).max(80);
const patch = z
  .record(z.string(), z.unknown())
  .refine(
    (p) => schema.safeParse({ ...defaults, ...p }).success,
    "Invalid scene settings",
  );
export const plugin = z
  .strictObject({
    api: z.literal(1),
    id: z.string().regex(/^[a-z][a-z0-9.-]{2,79}$/),
    name,
    version: z.int().positive(),
    effects: z
      .array(
        z.strictObject({
          name,
          settings: z
            .strictObject(effects)
            .extend({ effect: effects.effect.unwrap() }),
        }),
      )
      .max(50)
      .default([]),
    generators: z
      .array(
        z.strictObject({
          name,
          shots: z
            .array(
              z.strictObject({
                prompt: z.string().min(1).max(2000),
                settings: patch.optional(),
              }),
            )
            .min(1)
            .max(50),
        }),
      )
      .max(50)
      .default([]),
    assets: z
      .array(
        z.strictObject({
          name,
          kind: z.enum([...Object.keys(groups), "Clip"] as [Group | "Clip"]),
          settings: patch,
        }),
      )
      .max(200)
      .default([]),
    templates: z.array(template).max(100).default([]),
  })
  .refine(
    (p) =>
      p.effects.length +
        p.generators.length +
        p.assets.length +
        p.templates.length >
      0,
    "Empty plugin",
  );
export type Plugin = z.infer<typeof plugin>;
export function generatePack(
  g: Plugin["generators"][number],
  prompt: string,
  t: Timeline,
  p: Project,
) {
  const temp = { ...t, clips: [...t.clips] };
  for (const spec of g.shots) {
    const text = spec.prompt.replaceAll("$input", () => prompt);
    const { shot } = generate(text, temp, p.assets);
    shot.scene = schema.parse({ ...shot.scene, ...spec.settings });
    shot.end = shot.scene.frames;
    temp.clips.push(shot);
  }
  if (total(temp.clips) > 18000) throw Error("Sequence exceeds ten minutes");
  return temp.clips.slice(t.clips.length);
}
export function installPack(p: Project, a: Plugin) {
  const assets = a.assets.map((entry) => ({
    id: id(),
    kind: entry.kind,
    name: entry.name,
    scene: schema.parse({ ...defaults, ...entry.settings }),
    tags: [a.id],
  }));
  if (
    assets.some((x) =>
      p.assets.some((y) => x.kind === y.kind && x.name === y.name),
    ) ||
    a.templates.some((x) => p.templates?.some((y) => x.name === y.name))
  )
    throw Error("Asset or template name already exists");
  p.assets.push(...assets);
  if (a.templates.length)
    (p.templates ??= []).push(...structuredClone(a.templates));
}
export const example = plugin.parse({
  api: 1,
  id: "studio.storm",
  name: "Storm kit",
  version: 1,
  effects: [
    {
      name: "Arc burst",
      settings: {
        effect: "Electricity",
        emitter: "Wrist",
        particles: 48,
        effectLength: 50,
        effectScale: 1.6,
      },
    },
  ],
  generators: [
    {
      name: "Storm reveal",
      shots: [
        {
          prompt: "Wide shot in a rainy forest for 2 seconds. $input",
          settings: { sky: "#243159" },
        },
        {
          prompt: "$input looks surprised for 2 seconds",
          settings: {
            framing: "Portrait",
            direction: "Manual",
            effect: "Sparks",
          },
        },
      ],
    },
  ],
  assets: [
    {
      name: "Storm lantern",
      kind: "Prop",
      settings: { prop: "Lantern", glow: "#ffbd50" },
    },
  ],
  templates: [
    {
      name: "Storm title",
      design: {
        kind: "Title",
        motion: "Slide",
        text: "Storm",
        subtitle: "",
        at: 0,
        frames: 75,
        x: 50,
        y: 50,
        targetX: 50,
        targetY: 70,
        size: 7,
        ink: "#ffffff",
        accent: "#ffbd50",
        panel: "#243159",
      },
    },
  ],
});
