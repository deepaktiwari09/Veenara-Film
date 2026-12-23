import type { Painter } from "./animation";
import { gust } from "./living";
import { fps, type Scene } from "./scene";

const ink = "#17182d";
// Steady state response of a damped angular spring to periodic head motion.
// Evaluating the closed form makes seeking and offline export agree.
export function sway(s: Scene, f: number) {
  const t = f / fps,
    frequency = s.action === "Wave" ? 7 : 3;
  const stiffness = 48,
    drag = 4.5,
    elastic = stiffness - frequency ** 2,
    damping = drag * frequency;
  return (
    ((s.fabricMotion ?? 0.7) *
      10 *
      Math.sin(t * frequency - Math.atan2(damping, elastic))) /
      Math.hypot(elastic, damping) +
    gust(s, f) * 0.35 * (s.fabricMotion ?? 0.7)
  );
}
export function clothes(c: Painter, s: Scene) {
  const trim = s.trim ?? "#ffbb76";
  switch (s.outfit) {
    case "Uniform":
      c.poly([-58, 53, 0, 140, 57, 53], ink);
      c.poly([-45, 52, 0, 113, 45, 52], trim);
      for (const y of [136, 167, 198])
        for (const x of [-23, 23]) c.dot(x, y, 6, trim);
      c.line(-65, 218, 65, 218, 13, ink);
      break;
    case "Hoodie":
      c.rect(-66, 51, 132, 53, ink, 24);
      c.rect(-60, 56, 120, 43, trim, 22);
      for (const x of [-22, 22]) c.line(x, 91, x * 0.8, 136, 6, "#fff2de");
      c.poly([-31, 157, 31, 157, 57, 206, -57, 206], "#0004");
      break;
    case "Overalls":
      for (const x of [-41, 41]) c.line(x, 59, x, 153, 21, trim);
      c.rect(-66, 110, 132, 144, trim, 16);
      for (const x of [-41, 41]) c.dot(x, 125, 7, ink);
      c.rect(-31, 145, 62, 47, s.coat, 9);
      break;
    default:
      c.poly([-40, 45, 0, 115, 42, 45], ink);
      c.line(0, 112, 0, 219, 4, ink);
      c.rect(-57, 130, 42, 34, "#0003", 6);
      c.line(-56, 130, -16, 130, 4, s.trim ?? "#fff0cf");
  }
}
export function accessory(c: Painter, s: Scene, f: number) {
  const trim = s.trim ?? "#ffbb76";
  c.save();
  c.translate(0, 65);
  if (s.accessory === "Scarf") {
    c.rect(-60, -17, 126, 33, ink, 15);
    c.rect(-56, -14, 118, 26, trim, 13);
    c.translate(-39, 6);
    c.rotate(0.2 + sway(s, f));
    c.rect(-16, -5, 32, 115, ink, 6);
    c.rect(-12, -5, 24, 110, trim, 5);
    c.rect(-12, 81, 24, 8, s.coat);
  } else if (s.accessory === "Pendant") {
    c.rotate(sway(s, f) * 0.5);
    c.line(-31, -6, 0, 71, 4, trim);
    c.line(31, -6, 0, 71, 4, trim);
    c.dot(0, 70, 14, ink);
    c.dot(0, 70, 10, trim);
  } else if (s.accessory === "Bow tie") {
    c.poly([-33, -14, 33, 16, 33, -14, -33, 16], trim);
    c.dot(0, 0, 9, ink);
  }
  c.restore();
}
export function backHair(c: Painter, s: Scene, f: number) {
  if (s.hairstyle === "Crop") return;
  if (s.hairstyle === "Ponytail") {
    c.save();
    c.translate(-66, -46);
    c.rotate(0.28 + sway(s, f));
    c.dot(-10, 57, 32, ink, 91);
    c.dot(-10, 57, 27, s.hair, 86);
    c.rect(-31, -13, 49, 15, s.trim ?? "#ffbb76", 5);
    c.restore();
  } else if (s.hairstyle === "Curls") {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.48 - 0.3,
        x = 77 * Math.cos(a),
        y = -78 * Math.sin(a);
      c.dot(x, y, 33, ink);
      c.dot(x, y, 28, s.hair);
    }
  } else {
    c.dot(-43, -66, 61, ink);
    c.dot(-43, -66, 56, s.hair);
    c.dot(-60, -82, 16, "#ffffff20");
  }
}
export function hat(c: Painter, s: Scene) {
  const trim = s.trim ?? "#ffbb76";
  if (s.headwear === "Cap" || s.headwear === "Beanie") {
    c.rect(-88, -115, 170, 78, ink, 36);
    c.rect(-82, -110, 158, 68, s.coat, 31);
    if (s.headwear === "Beanie") c.dot(-14, -120, 19, trim);
    c.rect(-88, -66, s.headwear === "Cap" ? 207 : 174, 26, ink, 11);
    c.rect(-83, -61, s.headwear === "Cap" ? 197 : 164, 16, trim, 8);
  } else if (s.headwear === "Headphones") {
    c.line(-72, -1, -47, -89, 22, ink);
    c.line(-72, -1, -47, -89, 12, trim);
    c.rect(-99, -8, 48, 69, ink, 19);
    c.rect(-91, 0, 32, 53, trim, 14);
  }
}
