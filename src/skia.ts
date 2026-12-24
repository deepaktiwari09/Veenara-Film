import type {
  CanvasKit,
  GrDirectContext,
  Surface,
  Shader,
} from "canvaskit-wasm";
import { paint, overlay, type Painter } from "./engine/animation";
import { canvasPainter, draw } from "./canvas";
import type { Scene } from "./model";

export type Backend = "Skia Auto" | "Skia CPU" | "Canvas";
export type Renderer = {
  draw: (scene: Scene, frame: number) => void;
  close: () => void;
  name: string;
};
let loading: Promise<CanvasKit> | undefined;
async function load() {
  const [{ default: init }, { default: url }] = await Promise.all([
    import("canvaskit-wasm"),
    import("canvaskit-wasm/bin/canvaskit.wasm?url"),
  ]);
  return init({ locateFile: () => url });
}

// Own one surface per preview/export. A lost WebGL surface must never
// silently turn the remaining frames of an export black.
function open(kit: CanvasKit, w: number, h: number, gpu: boolean) {
  const buffer = document.createElement("canvas");
  buffer.width = w;
  buffer.height = h;
  let handle = 0,
    context: GrDirectContext | null = null,
    surface: Surface | null = null,
    lost = false;
  buffer.addEventListener("webglcontextlost", () => {
    lost = true;
  });
  function close() {
    surface?.dispose();
    context?.delete();
    if (handle > 0) kit.deleteContext(handle);
  }
  try {
    if (gpu) {
      handle = kit.GetWebGLContext(buffer, { preserveDrawingBuffer: 1 });
      if (handle > 0) context = kit.MakeWebGLContext(handle);
      if (context)
        surface = kit.MakeOnScreenGLSurface(context, w, h, kit.ColorSpace.SRGB);
    } else surface = kit.MakeSWCanvasSurface(buffer);
    if (!surface) throw Error("Skia surface unavailable");
    return { surface, buffer, close, lost: () => lost };
  } catch (error) {
    close();
    throw error;
  }
}

export function skiaPainter(
  k: CanvasKit,
  surface: Surface,
  w: number,
  h: number,
) {
  const c = surface.getCanvas(),
    brush = new k.Paint();
  brush.setAntiAlias(true);
  brush.setStrokeCap(k.StrokeCap.Round);
  brush.setStrokeJoin(k.StrokeJoin.Round);
  let alpha = 1;
  const alphaStack: number[] = [];
  function style(color: string, width = 0) {
    brush.setStyle(width ? k.PaintStyle.Stroke : k.PaintStyle.Fill);
    if (width) brush.setStrokeWidth(width);
    const rgba = k.parseColorString(color);
    rgba[3] *= alpha;
    brush.setColor(rgba);
    return brush;
  }
  function gradient(shader: Shader, rect: Float32Array) {
    try {
      style("#ffffff").setShader(shader);
      c.drawRect(rect, brush);
    } finally {
      brush.setShader(null);
      shader.delete();
    }
  }
  const painter: Painter = {
    pixels(rgba) {
      if (
        !c.writePixels(
          rgba,
          w,
          h,
          0,
          0,
          k.AlphaType.Opaque,
          k.ColorType.RGBA_8888,
          k.ColorSpace.SRGB,
        )
      )
        throw Error("Skia could not upload XYZ frame");
    },
    save: () => {
      alphaStack.push(alpha);
      c.save();
    },
    restore: () => {
      alpha = alphaStack.pop() ?? 1;
      c.restore();
    },
    translate: (x, y) => c.translate(x, y),
    scale: (x, y) => c.scale(x, y),
    rotate: (a) => c.rotate((a * 180) / Math.PI, 0, 0),
    blur: (pixels) => {
      const filter = pixels
        ? k.MaskFilter.MakeBlur(k.BlurStyle.Normal, pixels, false)
        : null;
      brush.setMaskFilter(filter);
      filter?.delete();
    },
    opacity: (a) => {
      alpha = a;
    },
    sky(a, b, d) {
      gradient(
        k.Shader.MakeLinearGradient(
          [0, 0],
          [0, h],
          [a, b, d].map((v) => k.parseColorString(v)),
          [0, 0.78, 1],
          k.TileMode.Clamp,
        ),
        k.XYWHRect(0, 0, w, h),
      );
    },
    halo(x, y, r, color) {
      gradient(
        k.Shader.MakeRadialGradient(
          [x, y],
          r,
          [
            k.parseColorString(color),
            k.parseColorString(color.slice(0, 7) + "00"),
          ],
          [0, 1],
          k.TileMode.Clamp,
        ),
        k.XYWHRect(x - r, y - r, r * 2, r * 2),
      );
    },
    dot(x, y, r, color, v = r) {
      c.drawOval(k.XYWHRect(x - r, y - v, r * 2, v * 2), style(color));
    },
    ring(x, y, r, width, color) {
      c.drawCircle(x, y, r, style(color, width));
    },
    rect(x, y, width, height, color, r = 0) {
      const rect = k.XYWHRect(
        x,
        y + Math.min(0, height),
        width,
        Math.abs(height),
      );
      if (r) c.drawRRect(k.RRectXY(rect, r, r), style(color));
      else c.drawRect(rect, style(color));
    },
    line(x, y, a, b, d, color) {
      c.drawLine(x, y, a, b, style(color, d));
    },
    poly(points, color) {
      const path = new k.PathBuilder()
        .addPolygon(points, true)
        .detachAndDelete();
      try {
        c.drawPath(path, style(color));
      } finally {
        path.delete();
      }
    },
    caption() {
      throw Error("Use the system text overlay");
    },
  };
  return { painter, close: () => brush.delete() };
}

export async function renderer(
  target: HTMLCanvasElement,
  mode: Backend,
): Promise<Renderer> {
  const { width: w, height: h } = target;
  if (mode !== "Canvas") {
    try {
      const k = await (loading ??= load());
      const device =
        mode === "Skia CPU"
          ? open(k, w, h, false)
          : (() => {
              try {
                return open(k, w, h, true);
              } catch {
                return open(k, w, h, false);
              }
            })();
      const { surface, buffer } = device;
      const backend = skiaPainter(k, surface, w, h);
      return {
        name: surface.reportBackendTypeIsGPU() ? "Skia WebGL" : "Skia CPU",
        draw(s, f) {
          if (device.lost())
            throw Error("GPU context lost. Retry with Skia CPU.");
          paint(
            backend.painter,
            w,
            h,
            { ...s, caption: false, fade: false },
            f,
          );
          surface.flush();
          const output = canvasPainter(target);
          target.getContext("2d")!.drawImage(buffer, 0, 0);
          overlay(output, w, h, s, f);
        },
        close() {
          backend.close();
          device.close();
        },
      };
    } catch (error) {
      console.warn("Skia unavailable", error);
    }
  }
  return {
    name: mode === "Canvas" ? "Canvas" : "Canvas fallback",
    draw: (s, f) => draw(target, s, f),
    close() {},
  };
}
