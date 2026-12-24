import type { Painter } from "./animation";
import type { Scene } from "./scene";
import type { pose } from "./stage";
import { opening } from "./props";
type Position = ReturnType<typeof pose>;
const phases = {
  Dawn: ["#7053a0", "#ffca9a", "#ffd195", -212, 12],
  Day: ["#368dd5", "#b9edf8", "#fffbdd", -92, -199],
  Sunset: ["#712e66", "#ff854a", "#ffb355", 216, 24],
  Night: ["#090f35", "#384876", "#aed6ff", 115, -140],
} as const;
export function daylight(s: Scene) {
  const phase = s.dayPhase ?? "Original";
  if (phase === "Original")
    return {
      top: s.sky,
      middle: s.setting === "Forest" ? "#80baa1" : "#ed8c76",
      color: "#fff0cf",
      x: 157,
      y: -121,
      stars: true,
    };
  const [top, middle, color, x, y] = phases[phase];
  return { top, middle, color, x, y, stars: phase === "Night" };
}
export function lightAt(s: Scene, f: number, p: Position) {
  if (!s.lightRig || s.lightRig === "Classic") return null;
  const sun = daylight(s);
  const actorX = p.x - p.pan * 0.55;
  let x = s.keyX ?? -180,
    y = s.keyY ?? -160,
    color = s.keyColor ?? "#ffe3b8";
  if (s.lightRig === "Sun") {
    x = sun.x;
    y = sun.y;
    color = sun.color;
  }
  if (s.lightRig === "Sweep")
    x +=
      Math.sin(
        (2 * Math.PI * f) / Math.max(1, (s.sourceSpan ?? s.frames) - 1),
      ) * 320;
  if (s.lightRig === "Prop") {
    if (!p.hasProp) return null;
    x = actorX + p.propX * p.scale;
    y = p.y + p.propY * p.scale;
    color = s.glow;
  }
  const aperture =
    s.lightRig === "Prop" && s.prop === "Lantern"
      ? 0.15 + 0.85 * opening(s, f)
      : 1;
  const power = (s.keyPower ?? 0.8) * aperture;
  const direction = x < actorX ? -1 : 1;
  return {
    x,
    y,
    color,
    power,
    direction,
    actorX,
    cast: Math.max(
      -160,
      Math.min(160, ((actorX - x) * 120) / Math.max(75, 191 - y)),
    ),
  };
}
export type Light = ReturnType<typeof lightAt>;
export function groundLight(c: Painter, s: Scene, p: Position, l: Light) {
  if (!l) return;
  c.save();
  c.opacity(l.power * (s.bloom ?? 0.6));
  c.halo(l.x, l.y, 320, l.color + "dc");
  c.halo(l.x, 191, 180, l.color + "66");
  c.opacity((s.shadowStrength ?? 0.7) * l.power);
  c.dot(
    l.actorX + l.cast * 0.5,
    198,
    75 * p.scale + Math.abs(l.cast) * 0.5,
    "#050416",
    14 * p.scale,
  );
  if (p.interaction && !p.interaction.strike)
    c.dot(
      l.actorX + p.interaction.distance * p.scale + l.cast * 0.5,
      198,
      75 * p.scale,
      "#050416",
      14 * p.scale,
    );
  if (p.rig) {
    if (p.partner && p.interaction)
      for (const foot of p.partner.rig.feet) {
        const contact = Math.max(0, 1 - Math.abs(196 - foot.y) / 24);
        if (contact)
          c.dot(
            l.actorX + (p.interaction.distance - foot.x) * p.scale,
            p.y + 196 * p.scale,
            24 * p.scale * contact,
            "#030214",
            5 * p.scale * contact,
          );
      }
    for (const foot of p.rig.feet) {
      const contact = Math.max(0, 1 - Math.abs(196 - foot.y) / 24);
      if (contact)
        c.dot(
          l.actorX + foot.x * p.scale,
          p.y + 196 * p.scale,
          24 * p.scale * contact,
          "#030214",
          5 * p.scale * contact,
        );
    }
  }
  if (p.hasProp) {
    const x = l.actorX + p.scale * p.propX,
      y = p.y + p.scale * p.propY;
    const size = p.scale * (s.propScale ?? 1);
    c.dot(
      x + (l.cast * Math.max(0, 191 - y)) / 360,
      197,
      34 * size,
      "#030214",
      7 * size,
    );
    c.opacity(s.reflection ?? 0.26);
    c.dot(x, 191 + Math.max(0, 191 - y) * 0.29, 31 * size, s.glow, 11 * size);
  }
  c.restore();
}
export function toon(c: Painter, l: Light, face: boolean) {
  if (!l) return;
  c.save();
  if (face) c.translate(10, 12);
  c.scale(l.direction, 1);
  c.opacity(l.power);
  if (face) {
    c.poly(
      [-63, -18, -44, -41, -26, -40, -35, 27, -10, 64, -39, 53, -60, 27],
      "#21153569",
    );
    c.line(54, -8, 57, 17, 7, l.color + "aa");
  } else {
    c.poly([-70, 98, -40, 74, -33, 239, -66, 218], "#17152e80");
    c.line(65, 98, 65, 209, 7, l.color + "aa");
  }
  c.restore();
}
