import type { Scene } from "./scene";
import type { Painter } from "./animation";

export function response(s: Scene) {
  const bounce = s.restitution ?? 0.65,
    drag = s.friction ?? 0.18;
  if (!s.physicalMaterial) return { bounce, drag };
  const factors = {
    Glow: 1,
    Glass: 0.86,
    Wood: 0.52,
    Fabric: 0.12,
    Metal: 0.94,
    Liquid: 0.35 * (1 - (s.viscosity ?? 0.3)),
  };
  const rough = s.roughness ?? 0.3;
  return {
    bounce: bounce * factors[s.finish ?? "Glow"] * (1 - 0.25 * rough),
    drag: drag + (1 - drag) * rough * 0.7,
  };
}
export function glassTint(s: Scene) {
  return (
    s.glow +
    Math.round(255 * (1 - (s.translucency ?? 0.45)))
      .toString(16)
      .padStart(2, "0")
  );
}
export function fluid(c: Painter, s: Scene, f: number, y: number, r: number) {
  const level = s.fillLevel ?? 0.65;
  if (!level) return;
  const viscosity = s.viscosity ?? 0.3;
  const surface = r * (1 - 2 * level);
  c.save();
  c.translate(0, y);
  c.rotate(
    (-(s.propAngle ?? 0) * Math.PI) / 180 +
      0.18 * (1 - viscosity) * Math.sin(f * 0.19),
  );
  const points: number[] = [];
  const angle = Math.acos(surface / r);
  for (let i = 0; i <= 36; i++) {
    const t = angle * (i / 18 - 1);
    points.push(r * Math.sin(t), r * Math.cos(t));
  }
  c.poly(points, s.glow);
  const width = r * Math.sin(angle);
  if (width > 1)
    c.dot(
      0,
      surface,
      width,
      "#ffffff66",
      Math.min(width * 0.16, r - Math.abs(surface)),
    );
  if (level > 0.15)
    for (let i = 0; i < 6; i++) {
      const depth = (i * 0.37 + f * 0.019 * (1 - viscosity)) % 1;
      const h = surface + (r - surface) * (0.1 + 0.8 * (1 - depth));
      c.dot(
        Math.sin(i * 7) * Math.sqrt(Math.max(0, r * r - h * h)) * 0.63,
        h,
        1.3,
        "#ffffffaa",
      );
    }
  c.restore();
}
export function surfaceDetail(c: Painter, s: Scene, f: number) {
  const rough = s.roughness ?? 0.3,
    n = s.textureDensity ?? 5;
  if (s.finish === "Wood" || s.finish === "Fabric") {
    for (let i = 0; i < n; i++) {
      const v = -12 + (24 * (i + 0.5)) / n;
      if (s.finish === "Wood") {
        c.line(-17, v + 4, 0, v + 5 + Math.sin(i * 3) * 3, 1.7, "#38181d66");
        c.line(0, v + 5 + Math.sin(i * 3) * 3, 16, v + 3, 1.7, "#38181d66");
      } else {
        c.line(-14, v, 14, v, 1.5, "#ffffff66");
        c.line(v, -14, v, 14, 1.5, "#24143866");
      }
    }
  }
  if (s.finish === "Metal" || s.finish === "Glass" || s.finish === "Liquid") {
    c.save();
    c.opacity(1 - rough * 0.86);
    const offset =
      s.lightRig === "Sweep"
        ? 12 *
          Math.sin(
            (2 * Math.PI * f) / Math.max(1, (s.sourceSpan ?? s.frames) - 1),
          )
        : 0;
    c.line(-9 + offset, -17, -15 + offset, 2, 2 + rough * 8, "#ffffffee");
    if (s.finish === "Metal")
      c.line(-7 + offset, -9, 13 + offset, 8, 5 + rough * 5, "#ffffffaa");
    c.restore();
  }
}
