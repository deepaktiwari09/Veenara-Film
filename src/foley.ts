import { sizes, total, type Timeline } from "./model";
import { pose } from "./engine/stage";
import { cameraView } from "./engine/camera";
import { bridge } from "./transition";
import { sourceAt } from "./engine/remap";
import { performer } from "./director";
import { faceAt } from "./engine/expression";
import { sway } from "./engine/wardrobe";
import { opening } from "./engine/props";
import { resolveWorld } from "./engine/world";
import { obstruction } from "./spatial";
export const buses = [
  "environment",
  "body",
  "steps",
  "wearables",
  "camera",
  "contacts",
  "props",
  "impacts",
] as const;
export function trace(t: Timeline, muted: string[] = [], seed = 42) {
  const n = total(t.clips);
  if (n < 15 || n > 3600)
    throw Error(
      "Select a timeline between 15 and 3,600 frames for a director pass.",
    );
  const [w, h] = sizes[t.ratio];
  const lines = ["frame,scene,source,x,y,z,distance,pan,blocked,value,state"];
  const scenes: Record<string, unknown> = {},
    actors: Record<string, unknown> = {},
    emitters: Record<string, unknown> = {},
    cast: Record<string, unknown> = {};
  const reactions: {
    frame: number;
    source: string;
    sound: string;
    material: string;
    strength: number;
  }[] = [];
  let frame = 0;
  for (const [index, c] of t.clips.entries()) {
    const s = c.scene,
      key = `s${index}`,
      actor = `a${index}`,
      prop = `p${index}`;
    const environment =
      t.director?.bed && t.director.bed !== "Auto"
        ? t.director.bed
        : s.room && s.room !== "Outside"
          ? "room"
          : s.landscape === "Lake" && s.weather !== "Rain"
            ? "ocean"
            : s.landscape === "Dunes"
              ? "desert"
              : s.weather === "Rain"
                ? "rain"
                : s.setting === "Observatory"
                  ? "night"
                  : s.setting.toLowerCase();
    const surface =
      t.director?.surface && t.director.surface !== "Auto"
        ? t.director.surface
        : s.setting === "Forest"
          ? "dirt"
          : "tile";
    scenes[key] = {
      environment,
      surface,
      floor_y: 0,
      reverb: t.director?.wet ?? (s.room && s.room !== "Outside" ? 0.25 : 0.08),
      room_scale: t.director?.roomScale ?? 1,
    };
    const profile =
      t.director?.performers.find((a) => a.name === s.actor) ??
      performer(s.actor);
    const cloth =
      profile.fabric === "Auto"
        ? s.outfit === "Overalls"
          ? "denim"
          : s.outfit === "Uniform"
            ? "leather"
            : "cotton"
        : profile.fabric;
    actors[actor] = {
      mass: profile.mass,
      shoes: profile.shoes,
      comic_blinks: profile.blinks,
      wearables: {
        elbow0: cloth,
        elbow1: cloth,
        chest: cloth,
        accessory:
          s.accessory === "Pendant"
            ? "chain"
            : s.accessory && s.accessory !== "None"
              ? "cotton"
              : "",
      },
    };
    cast[actor] = {
      species: "human",
      shoes: "boots",
      width: 1,
      height: 1,
      glasses: s.glasses,
      hat:
        s.headwear === "Headphones"
          ? "metal"
          : (s.headwear?.toLowerCase() ?? "none"),
      outfit: cloth,
    };
    const material =
      s.finish === "Liquid" || s.prop === "Flask"
        ? "glass"
        : s.finish === "Fabric"
          ? "cotton"
          : s.finish === "Wood"
            ? "wood"
            : s.finish === "Glass"
              ? "glass"
              : "metal";
    const machine = `machine${index}`;
    if (s.machinery && s.machinery !== "None")
      emitters[machine] = {
        voice: "motor",
        activation: 0.05,
        material: "metal",
      };
    emitters[prop] = {
      material,
      fluid: (s.prop === "Flask" || s.finish === "Liquid") && s.fillLevel !== 0,
      voice: s.prop === "Fan" ? "motor" : "reaction",
      activation: 0.25,
    };
    const blockers = resolveWorld(s.world ?? []);
    for (let out = c.start; out < c.end; out++, frame++) {
      const f = sourceAt(c, out);
      const p = pose(s, f, w, h),
        v = cameraView(s, p);
      const z = (260 * Math.min(w / 410, h / 540)) / v.z;
      function emit(
        name: string,
        x: number,
        y: number,
        depth: number,
        value = 0,
        state = "",
      ) {
        const dx = x - (v.x - p.pan),
          dy = y + v.y,
          distance = Math.hypot(dx, dy, depth - z);
        const pan = Math.min(
          1,
          Math.max(
            -1,
            ((dx * Math.cos(v.angle) + dy * Math.sin(v.angle)) *
              v.z *
              2 *
              (t.director?.width ?? 1)) /
              w,
          ),
        );
        const blocked = name.startsWith("@")
          ? 0
          : obstruction(blockers, [v.x - p.pan, -v.y, z], [x, y, depth]) *
            (t.director?.occlusion ?? 0.85);
        lines.push(
          [
            frame,
            key,
            name,
            ...[x, y, depth, distance, pan, blocked, value].map((n) =>
              n.toFixed(4),
            ),
            state,
          ].join(","),
        );
      }
      emit("@camera", v.x - p.pan, -v.y, z, 50 * v.z);
      emit("@direction", Math.sin(v.angle), Math.cos(v.angle), -1, v.angle);
      if (c.media) continue;
      if (s.machinery && s.machinery !== "None")
        emit(
          machine,
          s.machineX ?? -150,
          s.machinery === "Gears" ? -95 : 50,
          -80,
          s.machinery === "Gears" ? 1 : 0.3 + Math.abs(s.wind ?? 0),
        );
      if (
        t.director?.impacts !== false &&
        (out === c.start || sourceAt(c, out - 1) !== f)
      ) {
        const add = (
          sound: string,
          other: string,
          strength: number,
          source = prop,
        ) =>
          reactions.push({
            frame,
            sound,
            material: `${source === prop ? material : "skin"}+${other}`,
            source,
            strength: Math.min(2, Math.max(0.2, strength)),
          });
        for (const [kind, speed] of Object.entries(p.contacts ?? {}))
          add(
            kind === "floor" ? "bounce" : "impact",
            kind === "body" ? "metal" : surface,
            speed / 280,
          );
        if (p.interaction?.flash === 1) {
          if (s.interaction === "High five")
            add("hit", "skin", 1, actor + ".hand1");
          else
            add(
              p.interaction.strike ? "impact" : "touch",
              p.interaction.strike ? "metal" : "skin",
              0.85,
            );
        }
        if (s.prop === "Chest" && f > 0) {
          const a = opening(s, f - 1),
            b = opening(s, f);
          if (a <= 0.05 && b > 0.05) add("open", "metal", 0.7);
          if (a > 0.05 && b <= 0.05) add("close", "metal", 0.9);
        }
      }
      const x = p.x - p.pan,
        y = -p.y;
      const m = p.motion,
        face = faceAt(s, f),
        angle = m.inertia + m.nod * 0.48 + m.swing * 0.045 + face.behavior.tilt;
      const breath =
        profile.breathing &&
        ((face.behavior.mood === "Shocked" && face.behavior.raise > 0) ||
          (m.moving && Math.sin(m.phase / (m.run ? 3 : 4)) > 0.85));
      emit(actor + ".root", x, y, 0, angle);
      const joint = (
        part: string,
        dx: number,
        dy: number,
        value = 0,
        state = "",
      ) =>
        emit(
          `${actor}.${part}`,
          x + dx * p.scale,
          y - dy * p.scale,
          0,
          value,
          state,
        );
      joint(
        "head",
        face.behavior.dx + m.nod * 32,
        face.behavior.dy - 42 + m.nod * 28,
        angle,
        breath ? "3" : "0",
      );
      joint("eyes", face.x, face.y, Number(face.blink));
      joint("chest", 0, 100 + Math.sin(f * 0.15) * 2);
      joint("accessory", sway(s, f) * 55, 90 + m.swing * 5);
      joint(
        "hand0",
        p.bones?.left.wrist.x ?? -86 * (s.reach ?? 1) - m.swing * 44,
        p.bones?.left.wrist.y ?? 174 * (s.reach ?? 1),
      );
      joint(
        "elbow0",
        p.bones?.left.elbow.x ?? -68 - m.swing * 22,
        p.bones?.left.elbow.y ?? 124,
      );
      if (m.moving)
        for (const [j, side] of [-1, 1].entries()) {
          const step = m.swing * side,
            lift = Math.max(0, step) * (m.run ? 88 : 49);
          joint(
            "knee" + j,
            side * 32 + step * 49,
            107 + 183 * (s.torso ?? 1) - lift * 0.7,
          );
          emit(
            `${actor}.foot${j}`,
            x + (side * 32 + step * (m.run ? 68 : 44)) * p.scale,
            lift * p.scale,
            0,
          );
        }
      emit(actor + ".hand1", x + p.px * p.scale, y - p.hand * p.scale, 0);
      emit(
        actor + ".elbow1",
        x + (p.bones?.right.elbow.x ?? p.px * 0.6) * p.scale,
        y - (p.bones?.right.elbow.y ?? p.hand * 0.6) * p.scale,
        0,
      );
      if (s.prop !== "None")
        emit(
          prop,
          x + p.propX * p.scale,
          y - p.propY * p.scale,
          0,
          s.prop === "Fan"
            ? 1
            : s.prop === "Orb" || s.prop === "Crystal"
              ? p.lift
              : 0,
        );
      if (out === c.end - 1 && bridge({ clips: t.clips, index }, out))
        emit("@transition", v.x, -v.y, z, Math.min(15, s.bridgeFrames ?? 6));
    }
  }
  return {
    csv: lines.join("\n"),
    cast,
    reactions,
    config: {
      scenes,
      actors,
      emitters,
      units_per_meter: t.director?.units ?? 100,
      seed,
      muted,
    },
  };
}
