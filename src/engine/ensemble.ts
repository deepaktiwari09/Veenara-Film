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
export function relayPlan(s: Scene) {
  const steps: { i: number; launch: number; land: number }[] = [];
  if (
    !s.partner ||
    !s.puppet ||
    s.castMode === "Off screen" ||
    s.prop === "None" ||
    !["Pass", "Catch"].includes(s.interaction ?? "")
  )
    return steps;
  let free = (s.cue ?? 0) + (s.duration ?? 24) + 4;
  const ordered = (s.ensemble ?? [])
    .flatMap((a, i) =>
      a.receiveAt === undefined
        ? []
        : [{ i, land: a.receiveAt, launch: a.receiveAt - (a.airtime ?? 18) }],
    )
    .sort((a, b) => a.land - b.land);
  for (const step of ordered) {
    if (step.launch < free || step.land >= (s.sourceSpan ?? s.frames)) continue;
    steps.push(step);
    free = step.land + 4;
  }
  return steps;
}
function reachAt(
  f: number,
  at: number,
  sign: number,
  throwing: boolean,
  span = 8,
) {
  const u = Math.max(0, 1 - Math.abs(f - at) / span);
  if (!u) return;
  return {
    x: sign * (throwing ? 108 : 96),
    y: throwing ? -12 : 24,
    weight: u * u * (3 - 2 * u),
  };
}
export function releaseGoal(s: Scene, f: number, partner: boolean) {
  const first = relayPlan(s)[0];
  if (!first || partner !== (s.interaction === "Pass")) return;
  const gap = first.launch - (s.cue ?? 0) - (s.duration ?? 24);
  const side = s.ensemble![first.i].x < s.x ? -1 : 1;
  return reachAt(
    f,
    first.launch,
    partner ? -side : side,
    true,
    Math.min(gap, 9),
  );
}
export function ensembleAt(s: Scene, f: number, only?: number) {
  if (s.castMode === "Off screen") return [];
  const route = relayPlan(s);
  const u = Math.min(1, f / Math.max(1, (s.sourceSpan ?? s.frames) - 1));
  return (s.ensemble ?? [])
    .flatMap((a, i) => (only === undefined || only === i ? [{ a, i }] : []))
    .map(({ a, i }) => {
      const step = route.findIndex((r) => r.i === i);
      const receiver = route[step],
        next = step >= 0 ? route[step + 1] : undefined;
      const scene: Scene = {
        ...partnerScene(
          {
            ...s,
            partner: { ...a, reactionFrame: a.reactionFrame ?? receiver?.land },
          },
          f,
        ),
        partner: undefined,
        ensemble: undefined,
        interaction: "Off",
        heldItem: receiver ? "None" : a.puppet.prop,
        blinkPeriod: 71 + i * 3,
        prop: "None",
      };
      const x = a.x + a.travel * u,
        y = 191 - 196 * a.size;
      const prev = route[step - 1];
      const receive =
        receiver &&
        reachAt(
          f,
          receiver.land,
          (prev ? s.ensemble![prev.i].x : s.x) < x ? -1 : 1,
          false,
          next ? Math.min(8, (next.launch - receiver.land) / 2) : 8,
        );
      const goal =
        receive ||
        (next &&
          reachAt(
            f,
            next.launch,
            s.ensemble![next.i].x < x ? -1 : 1,
            true,
            Math.min(8, (next.launch - receiver.land) / 2),
          ));
      return {
        i,
        x,
        y,
        size: a.size,
        front: a.front,
        scene,
        goal,
        rig: sampleCast(scene, f, goal)!,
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
  const goal = releaseGoal(s, f, true);
  const rig = sampleCast(scene, f, goal)!;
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
  return { scene, rig, rise, goal };
}
