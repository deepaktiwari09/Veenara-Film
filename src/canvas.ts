import { paint, type Painter } from "./engine/animation";
import type { Scene } from "./engine/scene";
export function canvasPainter(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height;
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
    c.ellipse(x, y, r, v, 0, 0, Math.PI * 2);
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

  const painter: Painter = {
    pixels(rgba) {
      const image = c.createImageData(w, h);
      image.data.set(rgba);
      c.putImageData(image, 0, 0);
    },
    rect,
    dot,
    line,
    poly,
    halo,
    save: () => c.save(),
    restore: () => c.restore(),
    translate: (x, y) => c.translate(x, y),
    scale: (x, y) => c.scale(x, y),
    rotate: (a) => c.rotate(a),
    blur: (px) => {
      c.filter = px ? `blur(${px}px)` : "none";
    },
    opacity: (a) => {
      c.globalAlpha = a;
    },
    sky(top, middle, bottom) {
      let g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, top);
      g.addColorStop(0.78, middle);
      g.addColorStop(1, bottom);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    },
    ring(x, y, r, width, color) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(x, y, r, 0, 2 * Math.PI);
      c.stroke();
    },
    caption(text, x, y, size, maxWidth, outline, ink) {
      c.font = `bold ${size}px sans-serif`;
      c.textAlign = "center";
      c.lineWidth = outline;
      c.strokeStyle = ink;
      c.fillStyle = "white";
      c.strokeText(text, x, y, maxWidth);
      c.fillText(text, x, y, maxWidth);
    },
  };
  return painter;
}
export function draw(canvas: HTMLCanvasElement, s: Scene, f: number) {
  paint(canvasPainter(canvas), canvas.width, canvas.height, s, f);
}
