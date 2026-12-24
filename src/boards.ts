import { z } from "zod";
import {
  defaults,
  castClip,
  clip,
  type Asset,
  groups,
  id,
  schema,
  type Timeline,
  type Scene,
} from "./model";
import { currentLines } from "./writing";
import { castPartner, supporting } from "./engine/ensemble";
import { continueWorld } from "./continuity";
export const panelSchema = z.strictObject({
  id: z.uuid(),
  line: z.int().positive(),
  source: z.string(),
  note: z.string(),
  review: z.string().max(480).optional(),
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
  let location = shots[0]
    ? { ...shots[0].scene, ...continueWorld(shots[0]) }
    : undefined;
  let lastActor: string | undefined;
  let setSource: Asset | undefined;
  return lines.flatMap((l, i): Panel[] => {
    if (!l.text.trim()) return [];
    const prompt = l.reveal || l.text;
    const name = l.speaker
      ? (mentioned(names, l.speaker, true) ?? l.speaker)
      : (mentioned(names, prompt) ??
        mentioned(names, l.text) ??
        (/^(he|she|they|वह|वो)(?:\s|$)/iu.test(l.text)
          ? lastActor
          : undefined));
    if (name) lastActor = name;
    const existing = shots.find(
      (c) => c.scene.actor === name && c.scene.castMode !== "Off screen",
    );
    const set = assets.find(
      (a) =>
        a.kind === "Environment" && !a.archived && mentioned([a.name], prompt),
    );
    if (set && setSource !== set) {
      location = set.scene;
      setSource = set;
    }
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
    if (cast.scene.puppet && cast.scene.castMode !== "Off screen") {
      const other = catalog.filter(
        (a) =>
          a !== matches[0] &&
          a.scene.actor !== cast.scene.actor &&
          mentioned([a.name, a.scene.actor], prompt),
      );
      const prop = schema.shape.prop.options.find(
        (v) => v !== "None" && mentioned([v], prompt),
      );
      if (prop) cast.scene.prop = prop;
      const action = /\bruns?\b/i.test(prompt)
        ? "Run"
        : /\bwalks?\b/i.test(prompt)
          ? "Walk"
          : /\bpoints?\b/i.test(prompt)
            ? "Point"
            : /\bwaves?\b/i.test(prompt)
              ? "Wave"
              : l.kind === "Dialogue"
                ? "Talk"
                : undefined;
      if (action) cast.scene.acting = action;
      if (other.length) {
        const order = (a: Asset) =>
          normalized(prompt).indexOf(
            normalized(mentioned([a.name, a.scene.actor], prompt)!),
          );
        const [opening, ...later] = prompt.split(/\bthen\b/i);
        const recipient = opening.split(/\b(?:to|from|with)\s+/i).at(-1)!;
        const first = mentioned(
          other.flatMap((a) => [a.name, a.scene.actor]),
          recipient,
        );
        const role = (a: Asset) =>
          first === a.name || first === a.scene.actor ? 0 : 1;
        other.sort((a, b) => role(a) - role(b) || order(a) - order(b));
        if (other.length > 1)
          cast.scene.ensemble = other.slice(1, 33).map(supporting);
        const interaction = /high[- ]fives?/i.test(prompt)
          ? "High five"
          : prop && /\b(pass(es)?|hands?|gives?|throws?)\b/i.test(prompt)
            ? "Pass"
            : prop && /\b(catch(es)?|receives?)\b/i.test(prompt)
              ? "Catch"
              : "Off";
        Object.assign(cast.scene, {
          partner: castPartner(other[0]),
          angle: "Right34",
          interaction,
          cue: Math.floor(scene.frames * 0.18),
          duration: Math.min(60, Math.floor(scene.frames * 0.4)),
        });
        if (interaction === "High five") cast.scene.prop = "None";
        if (interaction === "Pass" || interaction === "Catch") {
          let at = cast.scene.cue! + cast.scene.duration!;
          for (const part of later) {
            const receives = part.match(
              /\b(?:toss(?:es)?|pass(?:es)?|throws?)\b.*?\bto\s+(.+)/i,
            )?.[1];
            const member =
              receives &&
              cast.scene.ensemble?.find((a) => mentioned([a.name], receives));
            if (member && member.receiveAt === undefined) {
              member.receiveAt = at += 26;
              member.view = member.x < 0 ? "Right34" : "Left34";
              cast.scene.frames = Math.max(cast.scene.frames, at + 15);
            }
          }
        }
        if (prop === "Lantern")
          Object.assign(cast.scene, { lightRig: "Prop", opening: 1 });
      }
    }
    if (
      location?.world?.some((n) => n.velocity || n.driftX || n.driftY || n.spin)
    ) {
      location = { ...location, ...continueWorld(clip(cast.scene)) };
    }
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
        choice: cast.scene.partner
          ? "Performance"
          : l.hook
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
          : p.scene.partner
            ? "Two shot"
            : "Follow";
  return { ...p.scene, direction };
}
