import { sizes, total, type Timeline } from "./model";
import { evaluateFrame } from "./engine/frame";
import { bridge } from "./transition";
import { sourceAt } from "./engine/remap";
import { performer } from "./director";
import { faceAt } from "./engine/expression";
import { sway } from "./engine/wardrobe";
import { opening } from "./engine/props";
import { obstruction } from "./spatial";
function shoeMaterial(shoes: string) {
  if (
    [
      "Sneakers",
      "Rubber",
      "Trainers",
      "HighTops",
      "Cleats",
      "Slippers",
    ].includes(shoes)
  )
    return "rubber";
  if (["Formal", "Loafers", "Flats", "Buckle", "Sandals"].includes(shoes))
    return "leather";
  return "boots";
}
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
    const custom = t.director?.performers.find((a) => a.name === s.actor);
    const profile = custom ?? performer(s.actor);
    if (!custom && s.puppet) profile.shoes = shoeMaterial(s.puppet.shoes);
    const cloth =
      profile.fabric === "Auto"
        ? s.puppet?.jacket === "Denim" || s.outfit === "Overalls"
          ? "denim"
          : s.puppet?.jacket === "Biker" || s.outfit === "Uniform"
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
      shoes: profile.shoes,
      width: s.build ?? 1,
      height: s.puppet?.height ?? 1,
      glasses: s.puppet?.glasses.toLowerCase() ?? s.glasses,
      hat:
        s.puppet?.hat.toLowerCase() ??
        (s.headwear === "Headphones"
          ? "metal"
          : (s.headwear?.toLowerCase() ?? "none")),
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
    for (let out = c.start; out < c.end; out++, frame++) {
      const f = sourceAt(c, out);
      const {
        position: p,
        view: v,
        world: blockers,
        ensemble,
      } = evaluateFrame(s, f, w, h);
      const z = (260 * Math.min(w / 410, h / 540)) / v.z;
      for (const a of ensemble) {
        const id = `e${index}_${a.i}`,
          d = a.scene.puppet!,
          shoes = shoeMaterial(d.shoes);
        cast[id] ??= {
          species: "human",
          shoes,
          width: a.scene.build ?? 1,
          height: d.height,
          glasses: d.glasses.toLowerCase(),
          hat: d.hat.toLowerCase(),
          outfit: "cotton",
        };
        actors[id] ??= { mass: 65, shoes, comic_blinks: false };
        const mark = (key: string, q: { x: number; y: number }) =>
          emit(
            `${id}.${key}`,
            a.x + q.x * a.size,
            (196 - q.y) * a.size,
            a.front ? 30 : -40,
          );
        mark("root", a.rig.hip);
        mark("head", a.rig.head);
        mark("chest", a.rig.chest);
        for (const j of [0, 1]) {
          mark("foot" + j, a.rig.feet[j]);
          mark("hand" + j, a.rig.hands[j]);
          mark("elbow" + j, a.rig.elbows[j]);
          mark("knee" + j, a.rig.knees[j]);
        }
      }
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
            kind === "world" && "surface" in p
              ? (p.surface?.toLowerCase() ?? surface)
              : kind === "body"
                ? "metal"
                : surface,
            speed / 280,
          );
        if (p.relay?.contact) add("touch", "skin", 0.95);
        if (p.interaction?.flash === 1) {
          if (s.interaction === "High five")
            add("hit", "skin", 1, actor + ".hand" + (p.rig?.hand ?? 1));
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
      const rig = p.rig;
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
      if (rig) {
        if (p.partner && p.interaction) {
          const { rig: b, scene: other, rise } = p.partner;
          const id = `b${index}`,
            distance = p.interaction.distance;
          const shoes = shoeMaterial(other.puppet!.shoes);
          const preset = t.director?.performers.find(
            (a) => a.name === other.actor,
          );
          cast[id] ??= {
            species: "human",
            shoes,
            width: other.build ?? 1,
            height: other.puppet!.height,
            glasses: other.puppet!.glasses.toLowerCase(),
            hat: other.puppet!.hat.toLowerCase(),
            outfit: "cotton",
          };
          actors[id] ??= {
            mass: preset?.mass ?? 65,
            shoes: preset?.shoes ?? shoes,
            comic_blinks: preset?.blinks ?? false,
          };
          const mark = (
            name: string,
            point: { x: number; y: number },
            value = 0,
          ) =>
            emit(
              `${id}.${name}`,
              x + (distance - point.x) * p.scale,
              y - (point.y + rise) * p.scale,
              0,
              value,
            );
          mark("root", b.hip, -b.tilt);
          mark("head", b.head, -b.tilt);
          mark("chest", b.chest);
          mark("eyes", b.head, b.blink);
          for (const i of [0, 1]) {
            mark("hand" + i, b.hands[i]);
            mark("elbow" + i, b.elbows[i]);
            mark("knee" + i, b.knees[i]);
            emit(
              `${id}.foot${i}`,
              x + (distance - b.feet[i].x) * p.scale,
              (196 - b.feet[i].y) * p.scale,
              0,
            );
          }
        }
        const moving = ["Walk", "Run", "Sneak"].includes(rig.action);
        const inhale =
          profile.breathing &&
          (rig.mood === "Shocked" ||
            (moving && Math.sin(rig.phase / 3) > 0.85));
        joint("root", rig.hip.x, rig.hip.y, rig.tilt);
        joint("head", rig.head.x, rig.head.y, rig.tilt, inhale ? "3" : "0");
        joint("eyes", rig.head.x + rig.gaze, rig.head.y, rig.blink);
        joint("chest", rig.chest.x, rig.chest.y);
        joint("accessory", rig.chest.x, rig.chest.y);
        for (const i of [0, 1]) {
          joint("hand" + i, rig.hands[i].x, rig.hands[i].y);
          joint("elbow" + i, rig.elbows[i].x, rig.elbows[i].y);
          joint("knee" + i, rig.knees[i].x, rig.knees[i].y);
          // The director detects touchdown from height above the local floor.
          const foot = rig.feet[i];
          emit(
            `${actor}.foot${i}`,
            x + foot.x * p.scale,
            (196 - foot.y) * p.scale,
            0,
          );
        }
        if (rig.item !== "None") {
          const source = `held${index}_${rig.item}`;
          emitters[source] ??= {
            material: {
              Tube: "glass",
              Cup: "ceramic",
              Book: "paper",
              Baton: "wood",
              Phone: "metal",
              Torch: "metal",
            }[rig.item],
            fluid: rig.item === "Tube" || rig.item === "Cup",
          };
          emit(
            source,
            x + rig.anchor.x * p.scale,
            y - rig.anchor.y * p.scale,
            0,
          );
        }
      } else if (s.castMode !== "Off screen") {
        emit(actor + ".root", x, y, 0, angle);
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
      }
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
