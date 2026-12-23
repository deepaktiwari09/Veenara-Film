import type { Painter } from "./animation";
import type { Scene } from "./scene";
import { glassTint, fluid, surfaceDetail } from "./materials";

export function opening(s: Scene, f: number) {
  const age = Math.max(0, f - (s.hingeFrame ?? 0)),
    t = Math.min(1, age / 18);
  const u = t * t * (3 - 2 * t);
  switch (s.actuation) {
    case "Open":
      return u;
    case "Close":
      return 1 - u;
    case "Loop":
      return (1 - Math.cos((age * Math.PI) / 24)) / 2;
    default:
      return s.opening ?? 0;
  }
}
export function drawProp(c: Painter, s: Scene, f: number) {
  const ink = "#17182d",
    paper = s.partColor ?? "#fff0cf",
    accent = s.glow;
  const glow = !s.finish || s.finish === "Glow";
  const color =
    s.finish === "Wood"
      ? "#b67646"
      : s.finish === "Metal"
        ? "#8498b8"
        : s.finish === "Glass" || s.finish === "Liquid"
          ? s.translucency === undefined && s.finish === "Glass"
            ? accent + "88"
            : glassTint(s)
          : accent;
  const open = opening(s, f);
  if (glow || s.prop === "Lantern") {
    c.opacity(s.light * (s.prop === "Lantern" ? 0.15 + 0.85 * open : 1));
    c.halo(0, 0, 190, accent + "dd");
    c.opacity(1);
  }
  switch (s.prop) {
    case "Chest":
      c.rect(-47, -11, 94, 54, ink, 8);
      c.rect(-42, -6, 84, 44, color, 4);
      c.save();
      c.translate(-43, -9);
      c.rotate(-open * 1.3);
      c.rect(-4, -27, 94, 31, ink, 9);
      c.rect(1, -22, 84, 21, color, 6);
      c.rect(33, -10, 17, 19, paper, 4);
      c.restore();
      c.rect(-8, 4, 16, 14, ink, 4);
      break;
    case "Lantern":
      c.ring(0, -39, 16, 5, ink);
      c.rect(-29, -35, 58, 74, ink, 9);
      c.rect(-24, -31, 48, 65, color, 7);
      c.rect(-19, 24 - open * 50, 38, 7 + open * 50, paper, 4);
      for (const y of [-39, 35]) c.rect(-36, y, 72, 10, ink, 4);
      break;
    case "Fan":
      for (let i = -5; i <= 5; i++) {
        c.save();
        c.translate(0, 35);
        c.rotate(i * (0.025 + open * 0.21));
        c.poly([0, 0, -11, -77, 12, -77], i % 2 ? color : paper);
        c.line(0, 0, 0, -66, 2, ink);
        c.restore();
      }
      c.dot(0, 35, 7, ink);
      break;
    case "Orb":
      if (
        (s.finish === "Glass" && s.translucency !== undefined) ||
        s.finish === "Liquid"
      )
        c.ring(0, 0, 34, 4, ink);
      else c.dot(0, 0, 36, ink);
      c.dot(0, 0, 32, color);
      if (s.finish === "Liquid") fluid(c, s, f, 0, 32);
      c.dot(-10, -11, 10, paper);
      break;
    case "Crystal":
      c.poly([0, -54, 29, 0, 0, 40, -28, 0], color);
      c.poly([0, -54, 0, 40, -28, 0], "#ffffff90");
      break;
    case "Flask":
      c.rect(-10, -45, 20, 47, paper);
      if (
        (s.finish === "Glass" && s.translucency !== undefined) ||
        s.finish === "Liquid"
      )
        c.ring(0, 11, 28, 4, paper);
      else c.dot(0, 8, 31, paper);
      c.dot(0, 11, 26, color);
      if (s.finish === "Liquid") fluid(c, s, f, 11, 26);
      c.rect(-15, -48 - open * 24, 30, 10, ink, 3);
      break;
    default:
      return;
  }
  if (
    s.roughness !== undefined ||
    s.textureDensity !== undefined ||
    s.finish === "Liquid" ||
    s.finish === "Fabric"
  )
    surfaceDetail(c, s, f);
  else {
    if (s.finish === "Metal") c.line(-13, -8, 13, 7, 6, "#ffffff99");
    if (s.finish === "Glass") c.line(-12, -19, -18, -5, 4, "#ffffffee");
    if (s.finish === "Wood")
      for (let j = 0; j < 3; j++)
        c.line(-14, j * 6, 13, j * 6 + 2, 2, "#38181d66");
  }
  if (glow)
    for (let i = 0; i < 16; i++)
      c.dot(
        Math.sin(i * 31 + f / 30) * 53,
        25 - ((17 * i + (f / 30) * 34) % 135),
        1 + (i % 3),
        accent,
      );
}
