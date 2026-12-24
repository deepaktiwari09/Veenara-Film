import {
  clip,
  defaults,
  groups,
  schema,
  type Asset,
  type Scene,
  type Timeline,
} from "./model";
import { environmentIdea } from "./engine/environment";
import { studios } from "./studios";

export function generate(
  prompt: string,
  t: Timeline,
  assets: Asset[],
  selected: Asset[] = [],
) {
  const speech = prompt.match(/["“]([^"”]+)["”]/u);
  const text = prompt.replace(speech?.[0] ?? "", "").toLowerCase();
  const matches = (name: string) =>
    name.trim() &&
    ` ${text.replace(/[.,!?]/g, " ")} `.includes(` ${name.toLowerCase()} `);
  const picked = new Map<Asset["kind"], Asset>();
  for (const a of [
    ...assets
      .filter((a) => matches(a.name))
      .sort((a, b) => a.name.length - b.name.length),
    ...selected,
  ]) {
    if (!a.archived && !a.media && a.kind !== "Sound") picked.set(a.kind, a);
  }
  const base = picked.get("Clip")?.scene ?? defaults;
  const shot = clip(base),
    s = shot.scene;
  const actor = t.clips.find((c) => !c.media && matches(c.scene.actor));
  if (actor)
    for (const key of groups.Character)
      Object.assign(s, { [key]: actor.scene[key] });
  if (
    /forest|city|tower|library|mountain|desert|lake|village|workshop|river|laboratory|gallery/.test(
      text,
    )
  )
    Object.assign(s, environmentIdea(text));
  if (/chest|box|flask|lantern|lamp|fan|crystal|orb|bottle/.test(text))
    Object.assign(
      s,
      studios.find((v) => v.group === "Prop" && v.describe)?.describe?.(text),
    );
  if (/without (a )?prop|no prop/.test(text)) s.prop = "None";
  if (/run|walk|sprint/.test(text)) {
    s.gait = /run|sprint/.test(text) ? "Run" : "Walk";
    s.travel = /left/.test(text) ? -280 : 280;
  }
  if (/wave/.test(text)) s.action = "Wave";
  if (/point/.test(text)) s.gesture = "Point";
  if (/happy|smil|laugh/.test(text)) s.mood = "Happy";
  if (/shock|surpris/.test(text)) s.mood = "Shocked";
  if (/angry|furious/.test(text)) s.mood = "Angry";
  if (/rain|snow|mist/.test(text))
    s.weather = /rain/.test(text)
      ? "Rain"
      : /snow/.test(text)
        ? "Snow"
        : "Mist";
  if (/close[- ]?up|wide shot|follow/.test(text)) {
    s.flight = "Off";
    s.direction = /close[- ]?up/.test(text)
      ? "Reaction"
      : /wide shot/.test(text)
        ? "Establish"
        : "Follow";
  }
  s.title = prompt.trim().slice(0, 80);
  s.prompt = prompt;
  if (speech) {
    s.script = speech[1];
    s.lipMode = "Script";
  }
  const seconds = text.match(/\b(\d+(?:\.\d+)?)\s*(?:s|seconds?)\b/);
  if (seconds) s.frames = Math.round(Number(seconds[1]) * 30);
  for (const [kind, a] of picked) {
    if (kind === "Sound") continue;
    if (a.audioBindings?.length)
      (shot.audioBindings ??= []).push(
        ...a.audioBindings.map((b) => ({ ...b, source: b.source ?? kind })),
      );
    if (kind !== "Clip")
      for (const k of groups[kind]) Object.assign(s, { [k]: a.scene[k] });
    if (a.id)
      (shot.origins ??= {})[kind] = {
        asset: a.id,
        global: false,
        version: (a.history?.length ?? 0) + 1,
      };
  }
  shot.scene = schema.parse(s);
  shot.end = s.frames;
  return { shot, used: [...picked.values()] };
}
