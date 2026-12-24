import type { Scene } from "./scene";
import type { Asset } from "../model";
import { sampleCast } from "./cast";
import type { contact } from "./interaction";

export function castPartner(asset: Asset): NonNullable<Scene["partner"]> {
  const { puppet, skin, hair, coat, headSize, build } = asset.scene;
  if (asset.archived || asset.kind !== "Character" || !puppet)
    throw Error("Choose a modular cast member");
  return {
    name: asset.name.slice(0, 80),
    asset: asset.id,
    version: (asset.history?.length ?? 0) + 1,
    puppet: structuredClone(puppet),
    skin,
    hair,
    coat,
    headSize,
    build,
    action: "Idle",
    mood: "Curious",
    view: "Right34",
    reaction: "Surprised",
  };
}

export function supporting(asset: Asset, i: number) {
  return {
    ...castPartner(asset),
    x: (i % 2 ? 1 : -1) * (175 + 100 * (Math.floor(i / 2) % 5)),
    travel: 0,
    size: Math.max(0.28, 0.69 - 0.13 * Math.floor(i / 10)),
    front: false,
    view: i % 2 ? ("Left34" as const) : ("Right34" as const),
  };
}
export function ensembleAt(s: Scene, f: number) {
  if (s.castMode === "Off screen") return [];
  const u = Math.min(1, f / Math.max(1, (s.sourceSpan ?? s.frames) - 1));
  return (s.ensemble ?? [])
    .map((a, i) => {
      const scene: Scene = {
        ...partnerScene({ ...s, partner: a }, f),
        partner: undefined,
        ensemble: undefined,
        interaction: "Off",
        heldItem: a.puppet.prop,
        blinkPeriod: 71 + i * 3,
        prop: "None",
      };
      const x = a.x + a.travel * u,
        y = 191 - 196 * a.size;
      return {
        i,
        x,
        y,
        size: a.size,
        front: a.front,
        scene,
        rig: sampleCast(scene, f)!,
      };
    })
    .sort((a, b) => a.size - b.size);
}
export function partnerScene(s: Scene, f: number): Scene {
  const a = s.partner!;
  const react = f >= (a.reactionFrame ?? (s.cue ?? 0) + (s.duration ?? 24));
  return {
    ...s,
    actor: a.name.slice(0, 48),
    puppet: a.puppet,
    skin: a.skin,
    hair: a.hair,
    coat: a.coat,
    headSize: a.headSize,
    build: a.build,
    castBeats: undefined,
    acting: a.action,
    angle: a.view,
    turn: 0,
    expressionName: react ? (a.reaction ?? a.mood) : a.mood,
    heldItem: "None",
    fromMood: undefined,
    stimulus: "None",
    attention: "Right",
    lipMode: "Off",
    headTilt: 0,
    blinkPeriod: 113,
    tempo: 1,
  };
}
export function blockPair(
  s: Scene,
  f: number,
  pair: NonNullable<ReturnType<typeof contact>>,
  lead: NonNullable<ReturnType<typeof sampleCast>>,
) {
  const scene = partnerScene(s, f);
  const rig = sampleCast(scene, f)!;
  const a = lead.hands[lead.hand],
    b = rig.hands[rig.hand];
  pair.px = a.x;
  pair.hand = a.y;
  pair.partnerX = b.x;
  pair.partnerY = b.y;
  let rise = 0;
  if (s.interaction === "High five") {
    // Move both marks into reach rather than stretching a shorter performer's arms.
    pair.distance += (a.x + b.x - pair.distance) * pair.reach;
    rise = (a.y - b.y) * pair.reach;
  } else if (
    s.prop !== "None" &&
    (s.interaction === "Pass" || s.interaction === "Catch")
  ) {
    // Keep one owner until the palms meet. After transfer the receiving arm
    // retracts with the same object, including when seeking backwards.
    const phase = (f - (s.cue ?? 0)) / (s.duration ?? 24);
    const u = Math.max(0, 1 - Math.abs(phase - 1));
    const reach = u * u * (3 - 2 * u);
    pair.distance += (a.x + b.x - pair.distance) * reach;
    rise = (a.y - b.y) * reach;
    const receiver = s.interaction === "Pass" ? phase >= 1 : phase < 1;
    const grip = (s.prop === "Lantern" ? 39 : -36) * (s.propScale ?? 1);
    pair.propX = receiver ? pair.distance - b.x : a.x;
    pair.propY = (receiver ? b.y + rise : a.y) + grip;
  } else {
    pair.flash = 0;
    pair.propX = a.x + (s.propX ?? 0);
    pair.propY = a.y - 42 + (s.propY ?? 0);
  }
  return { scene, rig, rise };
}
