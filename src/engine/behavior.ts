import type { Scene } from "./scene";
import { pose } from "./stage";

const traits = {
  Directed: { delay: 0, lean: 0, energy: 0, period: 103 },
  Curious: { delay: 3, lean: 1, energy: 0.65, period: 119 },
  Cautious: { delay: 6, lean: -1, energy: 0.4, period: 72 },
  Bold: { delay: 1, lean: 0.7, energy: 0.3, period: 145 },
  Playful: { delay: 2, lean: 0.4, energy: 1, period: 89 },
};
export function acting(s: Scene, f: number) {
  const personality = s.personality ?? "Directed",
    t = traits[personality];
  const strength = s.responsiveness ?? 1;
  const age = f - (s.reactionFrame ?? 0) - t.delay;
  const reaction =
    !s.stimulus || s.stimulus === "None" || age < 0
      ? 0
      : strength *
        Math.min(1, age / 4) *
        Math.max(0, Math.min(1, (36 - age) / 19));
  const mood: Scene["mood"] =
    reaction < 0.2
      ? s.mood
      : s.stimulus === "Praise"
        ? "Happy"
        : s.stimulus === "Threat" && personality === "Bold"
          ? "Angry"
          : s.stimulus === "Surprise" && personality === "Playful"
            ? "Happy"
            : "Shocked";
  const jitter = t.energy * strength * Math.sin(f * 0.14);
  let x = s.gazeX ?? 0,
    y = s.gazeY ?? 0;
  if (s.attention === "Camera") {
    x = -0.73;
    y = 0;
  }
  if (s.attention === "Left" || s.attention === "Right")
    x = s.attention === "Left" ? -1 : 1;
  if (s.attention === "Prop" && (s.prop !== "None" || s.puppet)) {
    const { propX, propY, hasProp, rig } = pose(s, f, 1, 1);
    if (hasProp) {
      x = Math.tanh((propX - (rig?.head.x ?? 25)) / 85);
      y = Math.tanh((propY - (rig?.head.y ?? -27)) / 75);
    }
  }
  const lean = s.stimulus === "Threat" && personality !== "Bold" ? -1 : t.lean;
  return {
    mood,
    x,
    y,
    period: t.period,
    tilt: jitter * 0.08 + reaction * lean * 0.22,
    dx: t.lean * strength * 5 + lean * reaction * 15,
    dy: jitter * 3 - (s.stimulus === "Praise" ? 12 : 8) * reaction,
    raise: reaction * 8,
  };
}
