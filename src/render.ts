import { Timeline, locate, total, sizes } from "./model";
import { invoke } from "@tauri-apps/api/core";
import { exclusive } from "./engineQueue";
import { Reader, mix } from "./media";

import { draw } from "./canvas";
import { composite, exposureBase } from "./transition";
import { sound } from "./engine/sound";
import { compile } from "./runtimeBridge";
import { renderer, type Backend } from "./skia";
import { compositionKey } from "./regeneration";
import { cache } from "./smartCache";
import { hardware } from "./hardware";
import { exchangeFiles } from "./exchange";
import { layers } from "./engine/runtime";
import { correct } from "./engine/grade";
import { paintCaptions } from "./engine/captions";
import { paintGraphics } from "./engine/graphics";
import { maskAt } from "./engine/compositing";
import { sourceAt } from "./engine/remap";
import { evaluate, place } from "./engine/curves";
export { draw, sound };
type RenderArgs =
  Parameters<typeof renderFrames> extends [unknown, ...infer Args]
    ? Args
    : never;
export function render(...args: RenderArgs) {
  args[1]("Waiting for the shared render queue…");
  return exclusive(
    "Film render",
    (report) => renderFrames(report, ...args),
    args[2],
  );
}
async function renderFrames(
  report: (percent: number) => void,
  timeline: Timeline,
  progress: (value: string) => void,
  signal: AbortSignal,
  backend: Backend = "Skia Auto",
  proxy = false,
  inspect?: (canvas: HTMLCanvasElement, frame: number, index: number) => void,
  control?: import("./renderQueue").Control,
  exchange = false,
  delivery?: import("./delivery").Delivery,
) {
  const t = compile(timeline),
    job = crypto.randomUUID(),
    canvas = document.createElement("canvas"),
    n = total(t.clips);
  if (n > 18000) throw Error("Export up to ten minutes at a time");
  if (t.captions) for (const c of t.clips) c.scene.caption = false;
  [canvas.width, canvas.height] = sizes[t.ratio];
  if (inspect) {
    const scale = 320 / Math.max(canvas.width, canvas.height);
    canvas.width = Math.round(canvas.width * scale);
    canvas.height = Math.round(canvas.height * scale);
  }
  const reader = new Reader();
  const readers = new Map<number, Reader>();
  const overlay = document.createElement("canvas");
  overlay.width = canvas.width;
  overlay.height = canvas.height;
  const device = await renderer(canvas, backend);
  let reused = 0;
  const { threads, slice } = hardware();
  let lastYield = performance.now();
  try {
    for (let frame = 0; frame < n; frame++) {
      report((95 * frame) / n);
      if (performance.now() - lastYield >= slice) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        lastYield = performance.now();
      }
      if (control) await control.checkpoint();
      signal.throwIfAborted();
      const { c, local: output, index } = locate(t.clips, frame),
        local = sourceAt(c, output);
      const stack = layers(t.video, frame);
      const key = inspect
        ? null
        : compositionKey(t, index, output, frame, stack, device.name);
      let data = await cache.get(key);
      if (data) reused++;
      else {
        if (c.media) await reader.frame(canvas, c.media.key, local);
        else {
          device.draw(exposureBase(c.scene), local);
          composite(canvas, c.scene, local, { clips: t.clips, index, output });
        }
        if (c.grade) correct(canvas, c.grade);
        if (c.keys?.length) {
          const ctx = canvas.getContext("2d")!,
            copy = overlay.getContext("2d")!;
          copy.resetTransform();
          copy.globalAlpha = 1;
          copy.drawImage(canvas, 0, 0);
          ctx.resetTransform();
          ctx.globalAlpha = 1;
          ctx.fillStyle = "black";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          place(canvas, overlay, evaluate(c.keys, local));
        }
        for (const { shot, local, opacity, i, composite: settings } of stack) {
          if (shot.media) {
            const r = readers.get(i) ?? new Reader();
            readers.set(i, r);
            await r.frame(overlay, shot.media.key, local);
          } else {
            draw(overlay, exposureBase(shot.scene), local);
            composite(overlay, shot.scene, local);
          }
          if (shot.grade) correct(overlay, shot.grade);
          place(
            canvas,
            overlay,
            evaluate(shot.keys, local),
            opacity,
            maskAt(settings, shot, local, canvas.width, canvas.height).apply,
          );
        }
        if (t.graphics) paintGraphics(canvas, t.graphics, frame);
        if (t.captions) paintCaptions(canvas, t.captions, frame);
        if (inspect) {
          inspect(canvas, frame, index);
          if (frame % 12 === 0) {
            progress(`Analyzing frame ${frame + 1} / ${n}`);
            await new Promise((resolve) => setTimeout(resolve, 0));
          }
          continue;
        }
        data = canvas.toDataURL("image/jpeg", 0.97).split(",")[1];
        await cache.put(key, data);
      }
      await invoke("put", {
        frame,
        job,
        data,
      });
      progress(
        `Rendering ${frame + 1} / ${n} · ${device.name} · ${reused} reused`,
      );
    }
    if (inspect) return device.name;
    if (control) await control.checkpoint();
    const bytes = await mix(
        t,
        sound(t),
        undefined,
        exchange
          ? async (index, data) => {
              await control?.checkpoint();
              const parts = [];
              for (let i = 0; i < data.length; i += 24576)
                parts.push(
                  btoa(String.fromCharCode(...data.subarray(i, i + 24576))),
                );
              await invoke("put", {
                job,
                frame: -2 - index,
                data: parts.join(""),
              });
            }
          : undefined,
      ),
      chunks = [];
    for (let i = 0; i < bytes.length; i += 24576)
      chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
    await invoke("put", { job, frame: -1, data: chunks.join("") });
    if (control) await control.checkpoint();
    signal.throwIfAborted();
    control?.encoding();
    report(96);
    progress("Encoding and verifying…");
    if (exchange)
      return await invoke<string>("exchange_job", {
        job,
        frames: n,
        ...exchangeFiles(timeline),
        scene: JSON.stringify(compile(timeline)),
      });
    if (delivery)
      return await invoke<string>("deliver", {
        job,
        frames: n,
        threads,
        width: canvas.width,
        height: canvas.height,
        ...delivery,
      });
    const path = await invoke<string>("finish", {
      job,
      frames: n,
      proxy,
      mastered: !!t.master,
      threads,
    });
    if (proxy) return path;
    return `${reused} frames reused · ${path}`;
  } finally {
    device.close();
    reader.close();
    for (const r of readers.values()) r.close();
    if (!inspect) await invoke("clean", { job }).catch(() => {});
  }
}
