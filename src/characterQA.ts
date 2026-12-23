import { sizes, type Timeline, type Scene } from "./model";
import { pose } from "./engine/stage";
import { sourceAt } from "./engine/remap";
import { observations, type Observation } from "./qualityShots";
import type { Report, Finding } from "./quality";
const fields = {
  identity: [
    "skin",
    "hair",
    "face",
    "eyes",
    "ears",
    "nose",
    "freckles",
    "glasses",
  ],
  anatomy: [
    "headSize",
    "build",
    "torso",
    "reach",
    "shoulderWidth",
    "upperArm",
    "forearm",
  ],
  wardrobe: ["coat", "outfit", "hairstyle", "headwear", "accessory", "trim"],
} as const;
const fallback: Partial<Scene> = {
  face: "Soft",
  eyes: "Round",
  ears: "Round",
  nose: "None",
  freckles: false,
  headSize: 1,
  build: 1,
  torso: 1,
  reach: 1,
  shoulderWidth: 54,
  upperArm: 68,
  forearm: 78,
  outfit: "Coat",
  headwear: "None",
  accessory: "None",
};
export function characterQA(t: Timeline): Report {
  const shots = observations(t),
    refs = new Map<string, Observation>(),
    findings: Finding[] = [];
  const [w, h] = sizes[t.ratio];
  const key = (s: Scene) => s.actor.trim().normalize("NFC").toLowerCase();
  for (const shot of shots) {
    const k = key(shot.scene);
    if (!refs.has(k) || (shot.locked && !refs.get(k)?.locked))
      refs.set(k, shot);
  }
  for (const shot of shots) {
    const s = shot.scene,
      ref = refs.get(key(s))!;
    function warn(code: string, text: string, frame = shot.at) {
      findings.push({
        frame,
        severity: "Review",
        code,
        message: `V${shot.lane} · ${s.actor} · ${text}`,
      });
    }
    if (!key(s)) warn("unnamed", "Missing performer name");
    if (shot !== ref)
      for (const [group, keys] of Object.entries(fields)) {
        const drift = keys.filter(
          (k) => (s[k] ?? fallback[k]) !== (ref.scene[k] ?? fallback[k]),
        );
        if (drift.length)
          warn(
            `character-${group}`,
            `${group} differs from ${ref.locked ? "locked " : ""}V${ref.lane} F${ref.at}: ${drift.map((k) => `${k} ${ref.scene[k] ?? fallback[k] ?? "default"} → ${s[k] ?? fallback[k] ?? "default"}`).join(", ")}`,
          );
      }
    if ((s.headSize ?? 1) / (s.build ?? 1) > 1.6)
      warn(
        "proportion",
        "Large head relative to shoulders. Inspect silhouette and collar.",
      );
    if (s.lipMode === "Audio" && !s.lipFrames?.length)
      warn("mouth-data", "Audio lip mode has no aperture data");
    if (s.ik) {
      let clamped = 0,
        first = -1,
        count = 0;
      for (let f = shot.start; f < shot.end; f += 3) {
        const bones = pose(s, sourceAt(shot, f), w, h).bones;
        if (!bones) continue;
        count++;
        if (bones.left.clamped || bones.right.clamped) {
          clamped++;
          if (first < 0) first = f;
        }
      }
      if (clamped && clamped >= count * 0.25)
        warn(
          "arm-reach",
          `Arm target exceeds reach on ${clamped}/${count} sampled poses`,
          shot.at + first - shot.start,
        );
    }
  }
  return {
    stage: "Character QA",
    summary: `${refs.size} performers · ${shots.length} generated shots. First character-locked appearance or earliest shot is the reference.`,
    findings,
  };
}
