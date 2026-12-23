import {
  id,
  groups,
  revise,
  schema,
  type Clip,
  type Scene,
  type Protection,
  type Group,
} from "./model";
export type Take = { id: string; parent?: string; name: string; scene: Scene };
const styles: [string, Partial<Scene>][] = [
  [
    "Discovery",
    {
      direction: "Establish",
      cameraMove: "Crane",
      gesture: "Point",
      mood: "Curious",
      weather: "Mist",
    },
  ],
  [
    "Alarm",
    {
      direction: "Reaction",
      cameraMove: "Handheld",
      gesture: "Reach",
      mood: "Shocked",
      weather: "Rain",
    },
  ],
  [
    "Celebration",
    {
      direction: "Follow",
      cameraMove: "Orbit",
      gesture: "Wave",
      mood: "Happy",
      weather: "Leaves",
    },
  ],
  [
    "Confrontation",
    {
      direction: "Reaction",
      cameraMove: "Dolly",
      gesture: "Point",
      mood: "Angry",
      weather: "Snow",
    },
  ],
  [
    "Detail",
    {
      direction: "Insert",
      cameraMove: "Track prop",
      gesture: "Reach",
      mood: "Curious",
      weather: "Clear",
    },
  ],
  [
    "Departure",
    {
      direction: "Establish",
      cameraMove: "Drone",
      gesture: "Bow",
      mood: "Happy",
      weather: "Snow",
    },
  ],
];
export function variations(
  c: Clip,
  parent: Take | undefined,
  locks: Protection[],
  round: number,
): Take[] {
  const protectedFields = new Set(
    [...c.locks, ...locks].flatMap((g) => groups[g as Group] ?? []),
  );
  return Array.from({ length: 3 }, (_, i) => {
    const [name, style] = styles[(i + round * 3) % styles.length];
    const scene: Scene = {
      ...(parent?.scene ?? c.scene),
      frames: c.scene.frames,
      flight: "Off",
      moveAmount: Math.min(1, 0.35 + 0.12 * round),
      ...style,
    };
    if (parent) {
      const inherit = (["Performance", "Camera", "Environment"] as const)[i];
      for (const k of groups[inherit])
        Object.assign(scene, { [k]: parent.scene[k] });
    }
    for (const k of protectedFields) Object.assign(scene, { [k]: c.scene[k] });
    return {
      name: `${name} · ${round + 1}`,
      id: id(),
      parent: parent?.id,
      scene: schema.parse(scene),
    };
  });
}
export function useTake(c: Clip, take: Take) {
  const clear = Object.fromEntries(
    Object.keys(c.scene)
      .filter((k) => !(k in take.scene))
      .map((k) => [k, undefined]),
  );
  revise(
    c,
    { ...clear, ...take.scene, frames: c.scene.frames },
    `Take: ${take.name}`,
    [c.start, c.end],
  );
}
