import type { Painter } from "./animation";
import type { Scene } from "./scene";
type Light = { color: string; power: number; direction: number } | null;
export type ReachCue = { x: number; y: number; weight: number };
import { faceAt } from "./expression";
import { parts } from "./castOptions";
import binary from "./castBinary";
import { usesBothHands } from "./interaction";

const rgb = (s: string) => parseInt(s.slice(1), 16);
const hex = (n: number) => n.toString(16).padStart(2, "0");
const ink = "#17182d";
export function beatAt(s: Scene, f: number) {
  const beats = s.castBeats ?? [];
  const index = beats.findLastIndex((b) => b.frame <= f);
  const beat = beats[index],
    previous = beats[index - 1];
  return {
    beat,
    previous,
    start: beat?.frame ?? 0,
    end: beats[index + 1]?.frame ?? s.sourceSpan ?? s.frames,
  };
}
function runtime() {
  let painter: Painter, light: Light, skin: number, hair: number, cloth: number;
  function color(n: number, a = 255, x = 0) {
    const alpha = a === 255 ? "" : hex(a);
    if (!light || n === 0x17182d)
      return "#" + n.toString(16).padStart(6, "0") + alpha;
    const key = rgb(light.color),
      side = x * light.direction;
    const strength =
      light.power *
      (n === cloth ? 0.19 : n === skin ? 0.29 : n === hair ? 0.34 : 0.42);
    return (
      "#" +
      [16, 8, 0]
        .map((shift) => {
          const base = (n >> shift) & 255;
          const lit =
            side < -7
              ? base * 0.65
              : side > 7
                ? (key >> shift) & 255
                : base * 0.7 + ((key >> shift) & 255) * 0.3;
          return hex(
            Math.max(
              0,
              Math.min(255, Math.round(base + (lit - base) * strength)),
            ),
          );
        })
        .join("") +
      alpha
    );
  }
  const wasm = new WebAssembly.Instance(
    new WebAssembly.Module(
      Uint8Array.from(atob(binary), (ch) => ch.charCodeAt(0)),
    ),
    {
      env: {
        sine: Math.sin,
        cosine: Math.cos,
        push: () => painter.save(),
        pop: () => painter.restore(),
        translate: (x: number, y: number) => painter.translate(x, y),
        rotate: (a: number) => painter.rotate(a),
        scale: (x: number, y: number) => painter.scale(x, y),
        ellipse(
          x: number,
          y: number,
          w: number,
          h: number,
          n: number,
          b: number,
          a: number,
        ) {
          if (b && a === 255) painter.dot(x, y, w + b * 0.5, ink, h + b * 0.5);
          if (b && a !== 255) {
            painter.save();
            painter.translate(x, y);
            painter.scale(1, h / w);
            painter.ring(0, 0, w, b, ink);
            painter.restore();
          }
          painter.dot(x, y, w, color(n, a, x), h);
          if (light && n === skin && w >= 30) {
            painter.dot(
              x + light.direction * w * 0.77,
              y,
              w * 0.16,
              light.color + hex(Math.round(64 * light.power)),
              h * 0.53,
            );
          }
        },
        segment(
          x: number,
          y: number,
          u: number,
          v: number,
          w: number,
          n: number,
          a: number,
        ) {
          painter.line(x, y, u, v, w, color(n, a, (x + u) / 2));
        },
        polygon(ptr: number, count: number, n: number, b: number) {
          const pts = Array.from(
            new Float32Array(
              (wasm.exports.memory as WebAssembly.Memory).buffer,
              ptr,
              count * 2,
            ),
          );
          painter.poly(pts, color(n));
          if (b)
            for (let i = 0; i < pts.length; i += 2) {
              const j = (i + 2) % pts.length;
              painter.line(pts[i], pts[i + 1], pts[j], pts[j + 1], b, ink);
            }
        },
      },
    },
  );
  const render = wasm.exports.render as (...args: number[]) => number;
  return (
    c: Painter | null,
    s: Scene,
    f: number,
    l: Light,
    goal?: ReachCue,
  ) => {
    if (c) painter = c;
    light = l;
    skin = rgb(s.skin);
    hair = rgb(s.hair);
    cloth = rgb(s.coat);
    if (l && s.effect === "Fire") {
      const flicker =
        0.82 + 0.11 * Math.sin(f * 1.4) + 0.07 * Math.sin(f * 0.63);
      light = { ...l, power: l.power * flicker, color: "#ff923e" };
    }
    const d = s.puppet!,
      // Solve joints before gaze. Looking at a grip must not recursively solve the stage.
      face = faceAt(
        !c && s.attention === "Prop" ? { ...s, attention: undefined } : s,
        f,
      );
    const { beat, previous, start, end } = beatAt(s, f);
    const mood = beat?.mood ?? s.expressionName ?? face.behavior.mood;
    const action =
      beat?.action ??
      s.acting ??
      (s.gait && s.gait !== "Still"
        ? s.gait
        : s.gesture === "Point"
          ? "Point"
          : s.action === "Wave" || s.gesture === "Wave"
            ? "Wave"
            : "Idle");
    const idx = (values: readonly string[], key: string) =>
      Math.max(0, values.indexOf(key));
    const paired = usesBothHands(s);
    const item = paired ? "None" : (beat?.prop ?? s.heldItem ?? d.prop);
    const phase = (f - (s.cue ?? 0)) / (s.duration ?? 24);
    const u = Math.max(0, 1 - Math.abs(phase - 1));
    const reach = paired ? u * u * (3 - 2 * u) : 0;
    c?.save();
    try {
      const size = Math.min(2.22, 2.28 / d.height, 2.35 / (s.headSize ?? 1));
      c?.translate(0, 196);
      c?.scale(size, size);
      const ptr = render(
        idx(parts.Body, d.body),
        idx(parts.Head, d.head),
        idx(parts.Hair, d.hair),
        idx(parts.Beard, d.beard),
        idx(parts.Eyes, d.eyes),
        idx(parts.Brows, d.brows),
        idx(parts.Nose, d.nose),
        idx(parts.Glasses, d.glasses),
        idx(parts.Hat, d.hat),
        idx(parts.Outfit, d.outfit),
        idx(parts.Shoes, d.shoes),
        idx(parts.Prop, item),
        idx(parts.Personality, d.personality),
        skin,
        hair,
        cloth,
        rgb(d.pants),
        rgb(d.accent),
        rgb(d.shoeColor),
        d.height,
        s.build ?? 1,
        s.headSize ?? 1,
        d.stride,
        d.tempo * (s.tempo ?? 1),
        Math.floor(f) - start,
        Math.max(1, end - start - 1),
        idx(parts.View, beat?.view ?? s.angle ?? "Front"),
        idx(parts.Action, action),
        idx(parts.Mood, mood),
        idx(parts.Mood, previous?.mood ?? s.fromMood ?? mood),
        (face.x - 7) / 3,
        face.mouth ?? 0,
        beat ? (beat.turn ?? 0) : (s.turn ?? 0),
        (s.headTilt ?? 0) + face.behavior.tilt * 57,
        s.blinkPeriod === undefined ? -1 : +face.blink,
        idx(parts.Ears, d.ears ?? "Round"),
        idx(parts.Mouth, d.mouth ?? "Classic"),
        start,
        Number(!c),
        idx(parts.Shirt, d.shirt ?? "Original"),
        idx(parts.Jacket, d.jacket ?? "None"),
        idx(parts.Trousers, d.trousers ?? "Straight"),
        idx(parts.Neckwear, d.neckwear ?? "None"),
        rgb(d.jacketColor ?? d.accent),
        goal?.weight ?? reach,
        (goal?.x ?? (s.separation ?? 220) * 0.5) / size,
        ((goal?.y ?? (s.interaction === "High five" ? -28 : 50)) - 196) / size,
        s.wind ?? 0,
        s.fabricMotion ?? 0.85,
      );
      if (c) return;
      // Copy into stage-local points immediately: the next sample reuses this buffer.
      const a = new Float32Array(
        (wasm.exports.memory as WebAssembly.Memory).buffer,
        ptr,
        28,
      );
      const roll = (a[22] * Math.PI) / 180;
      const cos = size * Math.cos(roll),
        sin = size * Math.sin(roll);
      function point(i: number, dy = 0) {
        const x = a[i * 2],
          y = a[i * 2 + 1] + dy;
        return { x: cos * x - sin * y, y: 196 + sin * x + cos * y };
      }
      const hand = a[23];
      const offset = {
        None: 0,
        Tube: -10,
        Baton: -14,
        Book: -8,
        Phone: -8,
        Cup: -6,
        Torch: -22,
      }[item];
      return {
        action,
        mood,
        item,
        hand,
        head: point(0),
        chest: point(1),
        hip: point(2),
        elbows: [point(3), point(4)],
        hands: [point(5), point(6)],
        knees: [point(7), point(8)],
        feet: [point(9, 5), point(10, 5)],
        anchor: point(5 + hand, offset),
        phase: a[24],
        blink: a[25],
        gaze: a[26],
        tilt: roll + (a[27] * Math.PI) / 180,
      };
    } finally {
      c?.restore();
    }
  };
}
let draw: ReturnType<typeof runtime> | undefined;
export function sampleCast(s: Scene, f: number, goal?: ReachCue) {
  if (!s.puppet || s.castMode === "Off screen") return;
  return (draw ??= runtime())(null, s, f, null, goal);
}
export function castActor(
  c: Painter,
  s: Scene,
  f: number,
  l: Light,
  goal?: ReachCue,
) {
  (draw ??= runtime())(c, s, f, l, goal);
}
