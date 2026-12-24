import { z } from "zod";
import {
  defaults,
  castClip,
  type Asset,
  groups,
  id,
  schema,
  type Timeline,
  type Scene,
} from "./model";
import { currentLines } from "./writing";
export const panelSchema = z.strictObject({
  id: z.uuid(),
  line: z.int().positive(),
  source: z.string(),
  note: z.string(),
  characterOrigin: z
    .object({
      asset: z.uuid(),
      version: z.int().positive(),
      global: z.boolean(),
    })
    .optional(),
  speaker: z.string().optional(),
  kind: z.enum(["Narration", "Dialogue", "Action"]).optional(),
  scene: schema,
  choice: z.enum(["Performance", "Establishing", "Close-up", "Insert"]),
});
export const boardsSchema = z.array(panelSchema).max(300);
export type Panel = z.infer<typeof panelSchema>;
const normalized = (value: string) =>
  value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
function mentioned(names: string[], text: string, exact = false) {
  const line = ` ${normalized(text)} `;
  return names
    .map((name) => ({ name, key: normalized(name) }))
    .filter(({ key }) => key && (!exact || ` ${key} ` === line))
    .map(({ name, key }) => ({
      name,
      index: line.indexOf(` ${key} `),
      length: key.length,
    }))
    .filter((m) => m.index >= 0)
    .sort((a, b) => a.index - b.index || b.length - a.length)[0]?.name;
}
export function panels(t: Timeline, assets: Asset[] = []) {
  const lines = currentLines(t);
  const shots = t.clips.filter((c) => !c.media).reverse();
  const catalog = assets.filter(
    (a) => !a.archived && a.kind === "Character" && a.scene.puppet,
  );
  const names = [
    ...catalog.flatMap((a) => [a.name, a.scene.actor]),
    ...shots.map((c) => c.scene.actor),
  ];
  let location = shots[0]?.scene;
  return lines.flatMap((l, i): Panel[] => {
    if (!l.text.trim()) return [];
    const prompt = l.reveal || l.text;
    const name = l.speaker
      ? (mentioned(names, l.speaker, true) ?? l.speaker)
      : (mentioned(names, prompt) ?? mentioned(names, l.text));
    const existing = shots.find(
      (c) => c.scene.actor === name && c.scene.castMode !== "Off screen",
    );
    const set = assets.find(
      (a) =>
        a.kind === "Environment" && !a.archived && mentioned([a.name], prompt),
    );
    if (set) location = set.scene;
    const appearance = Object.fromEntries([
      ...(existing ? groups.Character.map((k) => [k, existing.scene[k]]) : []),
      ...(location
        ? [...groups.Environment, ...groups.Lighting].map((k) => [
            k,
            location![k],
          ])
        : []),
    ]);
    const scene = schema.parse({
      ...defaults,
      setting: "City",
      backdrop: "Custom",
      glasses: "none",
      lightRig: "Studio",
      ...appearance,
      actor: name?.slice(0, 48) || "Off screen",
      castMode: name ? "On screen" : "Off screen",
      title: `Panel ${i + 1}`,
      script: l.kind === "Action" ? "" : l.text,
      prompt,
      prop: "None",
      action: l.kind === "Dialogue" ? "Wave" : "Idle",
      mood: /[?!？]/u.test(l.text) ? "Shocked" : l.payoff ? "Happy" : "Curious",
      effect: "None",
      frames: Math.min(
        18000,
        Math.max(36, Math.ceil(l.text.trim().split(/\s+/u).length * 12)),
      ),
    });
    const matches = catalog.filter(
      (a) => a.name === name || a.scene.actor === name,
    );
    const cast = castClip(scene, matches.length === 1 ? matches : [], name);
    if (matches.length > 1) cast.scene.castMode = "Off screen";
    return [
      {
        id: id(),
        source: l.text,
        line: i + 1,
        note: l.reveal ?? "",
        scene: cast.scene,
        speaker: l.speaker,
        kind: l.kind,
        characterOrigin:
          matches.length > 1
            ? undefined
            : (cast.origins?.Character ?? existing?.origins?.Character),
        choice: l.hook
          ? "Close-up"
          : l.kind === "Action"
            ? "Establishing"
            : "Performance",
      },
    ];
  });
}
export function panelScene(p: Panel): Scene {
  const direction =
    p.choice === "Close-up"
      ? "Reaction"
      : p.choice === "Establishing"
        ? "Establish"
        : p.choice === "Insert"
          ? "Insert"
          : "Follow";
  return { ...p.scene, direction };
}
