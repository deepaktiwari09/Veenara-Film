import type { Painter } from "./animation";
import { fps, type Scene } from "./scene";
const wrap = (v: number, span: number) => v - span * Math.floor(v / span);
export function gust(s: Scene, f: number) {
  return (
    (s.wind ?? 0) *
    (0.75 + 0.17 * Math.sin(f * 0.09) + 0.08 * Math.cos(f * 0.31))
  );
}
export function weatherPoint(s: Scene, f: number, i: number) {
  const t = f / fps,
    rain = s.weather === "Rain",
    mist = s.weather === "Mist";
  const speed = rain ? 690 : mist ? 0 : 57;
  const wind = s.wind ?? 0;
  return {
    x:
      wrap(
        i * 371.34 +
          t * (wind * 196 + (mist ? 24 : 0)) +
          (rain ? 0 : 21 * Math.sin(i + t)),
        1640,
      ) - 820,
    y: wrap(i * 263.91 + t * speed * (1 + (i % 4) * 0.14), 930) - 550,
  };
}
export function outdoors(c: Painter, s: Scene, f: number) {
  const time = (f / fps) * (s.activitySpeed ?? 1);
  if (s.activity === "Birds")
    for (let i = 0; i < 10; i++) {
      const x = wrap(i * 129 + time * 74, 1140) - 570,
        y = -151 + Math.sin(i * 7 + time) * 48,
        flap = Math.sin(time * 9 + i) * 8;
      for (const side of [-1, 1])
        c.line(x, y, x + side * 12, y + flap, 3, "#191b34");
    }
  if (s.activity === "Traffic") {
    c.rect(-1200, 124, 2400, 38, "#212338");
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 ? 1 : -1,
        x = dir * (wrap(i * 239 + time * (115 + i * 4), 1540) - 770),
        y = 117 + dir * 9;
      c.rect(x - 22, y, 44, 14, dir > 0 ? "#e67652" : "#61aec8", 5);
      c.rect(x - 12, y - 8, 24, 10, "#c7e7ef", 3);
      for (const side of [-1, 1]) c.dot(x + side * 12, y + 14, 5, "#141226");
      c.dot(x + dir * 20, y + 6, 3, "#fff8b4");
    }
  }
  if (s.activity === "Fireflies")
    for (let i = 0; i < 35; i++) {
      const x = 430 * Math.sin(i * 19 + time * 0.19),
        y = 145 * Math.cos(i + time * 0.54);
      c.halo(x, y, 16, "#fff27b88");
      c.dot(x, y, 2 + Math.sin(time * 3 + i), "#fffab8");
    }
  if (s.machinery === "Windmill") {
    const x = s.machineX ?? -150;
    c.poly([x - 32, 145, x - 13, -64, x + 13, -64, x + 32, 145], "#d9a278");
    c.save();
    c.translate(x, -64);
    c.rotate(time * (1.3 + 2 * (s.wind ?? 0)));
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.line(0, 0, 0, -92, 6, "#3b2437");
      c.poly([3, -27, 25, -90, 3, -90], "#fff3cf");
    }
    c.dot(0, 0, 11, "#43273a");
    c.restore();
  }
  const weather = s.weather;
  if (!weather || weather === "Clear") return;
  const count = Math.round(
    (weather === "Mist" ? 26 : weather === "Rain" ? 420 : 210) *
      (s.intensity ?? 0.65),
  );
  for (let i = 0; i < count; i++) {
    const { x, y } = weatherPoint(s, f, i);
    if (weather === "Mist") c.dot(x, y, 350, "#e3f1fa25", 93);
    if (weather === "Snow") c.dot(x, y, 1 + (i % 4), "#f9ffffdd");
    if (weather === "Leaves")
      c.line(
        x,
        y,
        x + Math.cos(i + f * 0.14) * 9,
        y + 6,
        5,
        i % 2 ? "#dc783a" : "#dfac47",
      );
    if (weather === "Rain")
      c.line(x, y, x + (s.wind ?? 0) * 9, y + 29, 1.8, "#cee8ff99");
  }
}
export function gears(c: Painter, s: Scene, f: number) {
  if (s.machinery !== "Gears") return;
  for (const side of [-1, 1]) {
    c.save();
    c.translate((s.machineX ?? -150) + side * 41, 95);
    c.rotate(
      ((side * f) / fps) * (s.activitySpeed ?? 1) +
        (side === 1 ? Math.PI / 12 : 0),
    );
    const color = side === 1 ? "#a9b4c5" : "#e5b571";
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.rect(-5, -45, 10, 13, color, 2);
      if (i % 3 === 0) c.line(0, 0, 0, -34, 7, color);
    }
    c.ring(0, 0, 31, 11, color);
    c.dot(0, 0, 11, "#26213a");
    c.restore();
  }
}
