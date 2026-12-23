import type { Painter } from "./animation";
import type { Scene } from "./scene";
import type { pose } from "./stage";

export function effectLayer(
  c: Painter,
  s: Scene,
  f: number,
  p: ReturnType<typeof pose>,
) {
  const mode = s.effect,
    age = f - (s.effectFrame ?? 0),
    length = s.effectLength ?? 60;
  if (!mode || mode === "None" || age < 0 || age >= length) return;
  if (
    s.emitter === "Prop" &&
    (s.prop === "None" || s.interaction === "High five")
  )
    return;
  const u = age / length,
    scale = s.effectScale ?? 1,
    count = s.particles ?? 38;
  let seed = s.seed ?? 1;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  c.save();
  const prop = s.emitter === "Prop";
  if (prop || s.emitter === "Wrist")
    c.translate(
      p.x - 0.55 * p.pan + p.scale * (prop ? p.propX : p.px),
      p.y + p.scale * (prop ? p.propY : p.hand),
    );
  else c.translate(0.45 * p.pan, 0);
  c.translate(s.effectX ?? 0, s.effectY ?? 0);
  c.scale(scale, scale);
  c.opacity(Math.min(1, (length - age) / Math.min(9, length)));
  if (mode === "Electricity") {
    seed += Math.floor(age / 2) * 107;
    const segments = Math.min(36, count);
    let x = 0,
      y = 0;
    for (let i = 1; i <= segments; i++) {
      const nx = i === segments ? 0 : random() * 48 - 24,
        ny = (-170 * i) / segments;
      c.line(x, y, nx, ny, 10, "#6866ff80");
      c.line(x, y, nx, ny, 3, "#e1faff");
      if (i % 5 === 0)
        c.line(nx, ny, nx + random() * 85 - 42, ny - 24, 2, "#b3f2ff");
      x = nx;
      y = ny;
    }
    c.halo(0, y, 68, "#77acffaf");
  } else {
    if (mode === "Fire") c.halo(0, -36, 136, "#ff6b21aa");
    if (mode === "Explosion") {
      c.halo(0, 0, 255 * (1 - u), "#ff8d39ee");
      c.ring(0, 0, 8 + 210 * Math.sqrt(u), 12 * (1 - u), "#ffeabe88");
    }
    for (let i = 0; i < count; i++) {
      const a = random(),
        b = random(),
        r = random(),
        t = (a + age / (24 + 28 * b)) % 1;
      const drift = (s.wind ?? 0) * t * 82;
      if (mode === "Fire" || mode === "Smoke") {
        const fire = mode === "Fire";
        const x =
          drift +
          (b - 0.5) * (fire ? 61 * (1 - t) : 38 + 67 * t) +
          Math.sin(8 * t + a * 3) * 9;
        const y = -t * (fire ? 105 : 165);
        if (fire)
          c.dot(
            x,
            y,
            2 + 16 * (1 - t),
            t > 0.68 ? "#ed552eaa" : t > 0.23 ? "#ff9c32cc" : "#fff1a2",
            4 + 24 * (1 - t),
          );
        else c.dot(x, y, 9 + 35 * t, t > 0.7 ? "#b1b2bf33" : "#63607c55");
      } else if (mode === "Water") {
        const x = (b - 0.5) * 188 * t + drift,
          y = -420 * t * (1 - t) * (1 + r * 0.4);
        c.line(
          x,
          y,
          x + (b - 0.5) * 6,
          y + 10 * (2 * t - 1),
          3 + r * 4,
          "#69cdffe6",
        );
        c.dot(x, y, 1.5, "#edffff");
      } else {
        const burst = mode === "Explosion",
          phase = mode === "Sparks" ? t : u;
        const angle = a * Math.PI * (burst ? 2 : 1);
        const distance = (65 + b * 170) * phase;
        const x = Math.cos(angle) * distance,
          y = -Math.sin(angle) * distance + phase ** 2 * (burst ? 80 : 156);
        if (mode === "Debris") {
          c.save();
          c.translate(x, y);
          c.rotate(r + phase * (a - 0.5) * 21);
          c.rect(-4, -6, 6 + 9 * r, 12, i % 2 ? "#573447" : "#a47b6b", 2);
          c.restore();
        } else if (burst)
          c.dot(
            x,
            y,
            1 + (1 - phase) * (12 + 19 * r),
            phase > 0.55 ? "#55405266" : i % 2 ? "#ff6329cc" : "#ffe998ee",
          );
        else c.line(x, y, x * 0.9, y * 0.9, 1 + r * 2, "#ffd67e");
      }
    }
  }
  c.restore();
}
