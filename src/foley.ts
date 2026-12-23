import { sizes, total, type Timeline } from "./model";
import { pose } from "./engine/stage";
import { cameraView } from "./engine/camera";
import { bridge } from "./transition";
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
    emitters: Record<string, unknown> = {},
    cast: Record<string, unknown> = {};
  let frame = 0;
  for (const [index, c] of t.clips.entries()) {
    const s = c.scene,
      key = `s${index}`,
      actor = `a${index}`,
      prop = `p${index}`;
    const environment =
      s.weather === "Rain"
        ? "rain"
        : s.setting === "Observatory"
          ? "night"
          : s.setting.toLowerCase();
    scenes[key] = {
      environment,
      surface: s.setting === "Forest" ? "dirt" : "tile",
      floor_y: 0,
      reverb: s.room && s.room !== "Outside" ? 0.25 : 0.08,
    };
    cast[actor] = {
      species: "human",
      shoes: "boots",
      width: 1,
      height: 1,
      glasses: s.glasses,
      hat: "none",
      outfit: "cotton",
    };
    emitters[prop] = {
      material: s.finish?.toLowerCase() ?? "metal",
      fluid: s.prop === "Flask",
      voice: s.prop === "Fan" ? "motor" : "reaction",
      activation: 0.25,
    };
    for (let f = c.start; f < c.end; f++, frame++) {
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
        const dx = x - v.x,
          dy = y + v.y,
          distance = Math.hypot(dx, dy, depth - z);
        const pan = Math.min(1, Math.max(-1, (dx * v.z * 2) / w));
        lines.push(
          [
            frame,
            key,
            name,
            ...[x, y, depth, distance, pan, 0, value].map((n) => n.toFixed(4)),
            state,
          ].join(","),
        );
      }
      emit("@camera", v.x, -v.y, z, 50 * v.z);
      emit("@direction", Math.sin(v.angle), Math.cos(v.angle), -1, v.angle);
      if (c.media) continue;
      const x = p.x - p.pan,
        y = -p.y;
      emit(actor + ".root", x, y, 0, p.motion.inertia);
      emit(actor + ".hand1", x + p.px * p.scale, y - p.hand * p.scale, 0);
      emit(
        actor + ".elbow1",
        x + p.px * p.scale * 0.6,
        y - p.hand * p.scale * 0.6,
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
      if (f === c.end - 1 && bridge({ clips: t.clips, index }, f))
        emit("@transition", v.x, -v.y, z, Math.min(15, s.bridgeFrames ?? 6));
    }
  }
  return {
    csv: lines.join("\n"),
    cast,
    config: { scenes, emitters, units_per_meter: 100, seed, muted },
  };
}
