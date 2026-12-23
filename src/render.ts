import { Scene, Timeline, locate, total, sizes } from "./model";
import { invoke } from "@tauri-apps/api/core";
export function draw(canvas: HTMLCanvasElement, s: Scene, f: number) {
  const c = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height;
  const u = f / Math.max(1, s.frames - 1),
    t = f / 30,
    pi = Math.PI;
  c.resetTransform();
  c.globalAlpha = 1;
  c.lineCap = "round";
  c.lineJoin = "round";
  const rect = (
    x: number,
    y: number,
    a: number,
    b: number,
    col: string,
    r = 0,
  ) => {
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(x, y, a, b, r);
    c.fill();
  };
  const dot = (x: number, y: number, r: number, col: string, v = r) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, r, v, 0, 0, pi * 2);
    c.fill();
  };
  const line = (
    x: number,
    y: number,
    a: number,
    b: number,
    d: number,
    col: string,
  ) => {
    c.strokeStyle = col;
    c.lineWidth = d;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  };
  const poly = (coords: number[], col: string) => {
    c.beginPath();
    for (let i = 0; i < coords.length; i += 2)
      c.lineTo(coords[i], coords[i + 1]);
    c.fillStyle = col;
    c.fill();
  };
  const halo = (x: number, y: number, r: number, col: string) => {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  const ink = "#17182d",
    gold = "#ffbb76",
    paper = "#fff0cf";
  let g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, s.sky);
  g.addColorStop(0.78, s.setting === "Forest" ? "#80baa1" : "#ed8c76");
  g.addColorStop(1, ink);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const z =
    Math.min(h / 540, w / 410) *
    s.zoom *
    (1 + 0.18 * (s.camera === "Push" ? u : s.camera === "Pull" ? 1 - u : 0));
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(z, z);
  let pan = s.camera === "Pan" ? 90 * (0.5 - u) : 0;
  c.translate(pan * 0.55, 0);
  for (let i = 0; i < 190; i++)
    dot(
      ((i * 353) % 1900) - 950,
      ((i * 137) % 750) - 540,
      1 + (i % 3) * 0.45,
      `rgba(255,242,204,${0.55 + 0.38 * Math.sin(i + t)})`,
    );
  halo(157, -121, 175, "#ffe3b885");
  dot(157, -121, 52, paper);
  for (let i = -12; i < 12; i++) {
    let x = i * 90,
      y = 60 + Math.cos(i * 27) * 45;
    if (s.setting === "City") {
      rect(x, y - 82, 86, 600, "#362947");
      for (let j = 0; j < 30; j++)
        rect(
          x + 8 + (j % 5) * 15,
          y - 70 + Math.floor(j / 5) * 21,
          7,
          11,
          (i + j) % 3 ? gold : "#6f4661",
        );
    } else {
      poly([x - 150, 240, x, y - 100, x + 200, 240], "#534768");
      poly(
        [x - 60, y + 36, x, y - 100, x + 80, y + 36, x + 5, y - 6],
        "#a38598",
      );
    }
  }
  for (let i = -35; i < 35; i++) {
    const x = i * 30,
      y = 125 + Math.cos(7 * i) * 16;
    const a = s.setting === "Forest" ? 5 + 3 * Math.sin(i) : 1;
    for (let j = 0; j < 3; j++)
      poly(
        [
          x - 25 * a,
          y + j * 27,
          x,
          y + (j * 27 - 80) * a,
          x + 25 * a,
          y + j * 27,
        ],
        s.setting === "Forest" ? "#163f46" : "#302841",
      );
  }
  if (s.setting === "Observatory" || s.setting === "Laboratory") {
    c.strokeStyle = ink;
    c.lineWidth = 50;
    c.beginPath();
    c.arc(0, 70, 350, 0, 2 * pi);
    c.stroke();
    for (let i = -5; i <= 5; i++)
      rect(i * 225 - 112, -900, 13, 1200, "#17182d9c");
    for (let k of [-1, 1]) {
      c.save();
      c.scale(k, 1);
      rect(297, -500, 650, 1220, ink);
      for (let j = 0; j < 6; j++) {
        const y = 160 - j * 94;
        rect(276, y, 500, 13, "#815064");
        for (let i = 0; i < 10; i++) {
          const x = 296 + i * 30,
            b = 33 + ((i * 31 + j * 19) % 51);
          rect(
            x,
            y - b,
            25,
            b,
            ["#c26651", "#376075", "#744563", "#d09a69"][(i + j) % 4],
            3,
          );
          rect(x + 1, y - b + 8, 23, 3, gold);
        }
      }
      rect(186, 84, 110, 130, "#292039", 9);
      rect(196, 94, 89, 43, "#477683", 5);
      for (let i = 0; i < 10; i++)
        rect(204 + i * 7, 116, 4, Math.sin(t * 4 + i) * 14, s.glow);
      for (let i = 0; i < 3; i++)
        dot(214 + i * 26, 158, 8, i === 0 ? gold : "#524663");
      c.restore();
    }
    if (s.setting === "Observatory") {
      c.save();
      c.translate(-213, 28);
      line(0, 0, -55, 180, 12, ink);
      line(0, 0, 54, 180, 12, ink);
      c.rotate(0.45);
      rect(-117, -24, 153, 48, ink, 8);
      rect(-106, -21, 115, 30, "#456682", 6);
      rect(-117, -32, 20, 64, gold, 5);
      rect(22, -13, 58, 26, ink, 6);
      dot(0, 10, 15, gold);
      c.restore();
    }
  }
  rect(-1200, 191, 2400, 950, ink);
  c.translate(s.x + pan * 0.45 - 32, Math.sin(t * 3) * 2);
  const lift =
    s.action === "Raise"
      ? Math.min(1, u * 1.85)
      : s.action === "Idle"
        ? 0
        : 0.85;
  const hand =
    107 - 100 * lift + (s.action === "Wave" ? Math.sin(t * 9) * 20 : 0);
  const px = 136 + (s.action === "Wave" ? Math.sin(t * 7) * 16 : 0),
    py = hand - 42 + (s.action === "Float" ? Math.sin(4 * t) * 16 : 0);
  const bob = Math.sin(3 * t) * 3;
  line(-50, 74, -86, 174, 44, ink);
  line(-50, 74, -86, 174, 35, s.coat);
  line(54, 79, 90, 122, 47, ink);
  line(90, 122, px, hand, 45, ink);
  line(54, 79, 90, 122, 36, s.coat);
  line(90, 122, px, hand, 34, s.coat);
  rect(-78, 42, 155, 225, ink, 52);
  rect(-72, 48, 143, 213, s.coat, 48);
  poly([-40, 45, 0, 115, 42, 45], ink);
  line(0, 112, 0, 219, 4, ink);
  rect(-57, 130, 42, 34, "#0003", 6);
  line(-56, 130, -16, 130, 4, paper);
  dot(0, 39, 24, s.skin, 34);
  c.save();
  c.translate(0, -42 + bob);
  c.rotate(-0.08 + lift * 0.09);
  dot(-43, -66, 61, ink);
  dot(-43, -66, 56, s.hair);
  dot(-60, -82, 16, "#ffffff20");
  dot(0, -8, 92, ink, 96);
  dot(0, -8, 87, s.hair, 91);
  dot(-70, 30, 20, ink);
  dot(-70, 30, 15, s.skin);
  rect(-62, -59, 144, 145, ink, 61);
  rect(-57, -54, 134, 135, s.skin, 56);
  dot(-29, 40, 19, "#c2494c66", 8);
  dot(65, 40, 11, "#c2494c66", 7);
  dot(-36, -45, 49, s.hair, 35);
  dot(14, -60, 38, s.hair, 23);
  line(-65, 10, -30, 14, 7, ink);
  line(21, 14, 39, 14, 6, ink);
  for (const x of [-6, 56]) {
    if (s.glasses === "round") {
      dot(x, 15, 31, ink);
      dot(x, 15, 26, paper);
    } else if (s.glasses === "square") {
      rect(x - 29, -11, 58, 53, ink, 12);
      rect(x - 24, -6, 48, 43, paper, 9);
    }
    const blink = f % 103 > 98;
    dot(x + 7, 17 - 4 * lift, 9, ink, blink ? 1 : 14);
    if (!blink) dot(x + 10, 11 - 4 * lift, 3, "#fff");
    const slope = (s.mood === "Angry" ? 9 : -5) * (x < 0 ? 1 : -1);
    line(x - 14, -24 - slope, x + 10, -24 + slope, 6, ink);
  }
  if (s.mood === "Happy") {
    dot(26, 57, 18, ink, 10);
    line(13, 51, 39, 51, 5, paper);
  } else if (s.mood === "Shocked") dot(26, 56, 10, ink, 14);
  else line(18, 58, 35, 56, 4, ink);
  c.restore();
  dot(px, hand, 21, ink);
  dot(px, hand, 16, s.skin);
  if (s.prop !== "None") {
    c.globalAlpha = s.light;
    halo(px, py, 190, s.glow + "dd");
    c.globalAlpha = 1;
    if (s.prop === "Orb") {
      dot(px, py, 36, ink);
      dot(px, py, 32, s.glow);
      dot(px - 10, py - 11, 10, paper);
    }
    if (s.prop === "Crystal") {
      poly([px, py - 54, px + 29, py, px, py + 40, px - 28, py], s.glow);
      poly([px, py - 54, px, py + 40, px - 28, py], "#ffffff90");
    }
    if (s.prop === "Flask") {
      rect(px - 10, py - 45, 20, 47, paper);
      dot(px, py + 8, 31, paper);
      dot(px, py + 11, 26, s.glow);
      rect(px - 15, py - 48, 30, 10, ink, 3);
    }
    for (let i = 0; i < 16; i++)
      dot(
        px + Math.sin(i * 31 + t) * 53,
        py + 25 - ((17 * i + t * 34) % 135),
        1 + (i % 3),
        s.glow,
      );
  }
  c.restore();
  if (s.caption && s.script.trim()) {
    const words = s.script.trim().split(/\s+/),
      start = Math.floor(u * 0.999 * Math.ceil(words.length / 4)) * 4;
    const text = words.slice(start, start + 4).join(" ");
    c.font = `bold ${Math.min(w * 0.055, h * 0.062)}px sans-serif`;
    c.textAlign = "center";
    c.lineWidth = h * 0.012;
    c.strokeStyle = ink;
    c.fillStyle = "white";
    c.strokeText(text, w / 2, h * 0.84, w * 0.9);
    c.fillText(text, w / 2, h * 0.84, w * 0.9);
  }
  if (s.fade) {
    c.globalAlpha = Math.max(0, 1 - Math.min(f, s.frames - 1 - f) / 9);
    rect(0, 0, w, h, "black");
    c.globalAlpha = 1;
  }
}

import { Reader, mix } from "./media";
export function sound(t: Timeline) {
  const n = total(t.clips) * 1600;
  const bytes = new Uint8Array(44 + n * 4),
    d = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode("RIFF    WAVEfmt "));
  bytes.set(new TextEncoder().encode("data"), 36);
  for (const [i, v] of [
    [4, 36 + n * 4],
    [16, 16],
    [24, 48000],
    [28, 192000],
    [40, n * 4],
  ])
    d.setUint32(i, v, true);
  for (const [i, v] of [
    [20, 1],
    [22, 2],
    [32, 4],
    [34, 16],
  ])
    d.setUint16(i, v, true);
  let offset = 44;
  for (const { scene: s, start, end, media } of t.clips) {
    if (media) {
      offset += (end - start) * 6400;
      continue;
    }
    const hz = { City: 65, Forest: 110, Laboratory: 82, Observatory: 98 }[
      s.setting
    ];
    for (let i = start * 1600; i < end * 1600; i++) {
      const sec = i / 48000,
        phase = sec * 2 * Math.PI,
        u = i / (s.frames * 1600),
        age = sec - (s.frames / 30) * (s.action === "Raise" ? 0.54 : 0.12);
      const bed =
        0.16 * Math.sin(hz * phase) + 0.1 * Math.sin((hz * 1.5 + 0.25) * phase);
      const ping =
        s.prop === "None" || age < 0
          ? 0
          : 0.45 *
            Math.sin(
              age * 6.283 * { Orb: 660, Crystal: 880, Flask: 522 }[s.prop],
            ) *
            Math.exp(-age * 4);
      const air =
        s.camera === "Still"
          ? 0
          : 0.05 * Math.sin(u * Math.PI) * Math.sin(i * i * 0.008);
      const gain =
        32000 *
        s.volume *
        Math.min(1, (i - start * 1600) / 500, (end * 1600 - i) / 500);
      for (const pan of [0.65, 1]) {
        d.setInt16(offset, gain * (bed + air + pan * ping), true);
        offset += 2;
      }
    }
  }
  return bytes;
}
export async function render(
  t: Timeline,
  progress: (value: string) => void,
  signal: AbortSignal,
) {
  const job = crypto.randomUUID(),
    canvas = document.createElement("canvas"),
    n = total(t.clips);
  if (n > 18000) throw Error("Export up to ten minutes at a time");
  [canvas.width, canvas.height] = sizes[t.ratio];
  const reader = new Reader();
  try {
    for (let frame = 0; frame < n; frame++) {
      signal.throwIfAborted();
      const { c, local } = locate(t.clips, frame);
      if (c.media) await reader.frame(canvas, c.media.key, local);
      else draw(canvas, c.scene, local);
      await invoke("put", {
        frame,
        job,
        data: canvas.toDataURL("image/jpeg", 0.97).split(",")[1],
      });
      progress(`Rendering ${frame + 1} / ${n}`);
    }
    const bytes = await mix(t, sound(t)),
      chunks = [];
    for (let i = 0; i < bytes.length; i += 24576)
      chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
    await invoke("put", { job, frame: -1, data: chunks.join("") });
    signal.throwIfAborted();
    progress("Encoding and verifying…");
    return await invoke<string>("finish", { job, frames: n });
  } finally {
    reader.close();
    await invoke("clean", { job }).catch(() => {});
  }
}
