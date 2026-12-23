import { Timeline, locate, total, sizes } from "./model";
import { invoke } from "@tauri-apps/api/core";
import { Reader, mix } from "./media";

import { draw } from "./canvas";
import { composite, exposureBase } from "./transition";
import { sound } from "./engine/sound";
import { compile } from "./runtimeBridge";
import { renderer, type Backend } from "./skia";
export { draw, sound };
export async function render(
  timeline: Timeline,
  progress: (value: string) => void,
  signal: AbortSignal,
  backend: Backend = "Skia Auto",
) {
  const t = compile(timeline),
    job = crypto.randomUUID(),
    canvas = document.createElement("canvas"),
    n = total(t.clips);
  if (n > 18000) throw Error("Export up to ten minutes at a time");
  [canvas.width, canvas.height] = sizes[t.ratio];
  const reader = new Reader();
  const device = await renderer(canvas, backend);
  try {
    for (let frame = 0; frame < n; frame++) {
      signal.throwIfAborted();
      const { c, local, index } = locate(t.clips, frame);
      if (c.media) await reader.frame(canvas, c.media.key, local);
      else {
        device.draw(exposureBase(c.scene), local);
        composite(canvas, c.scene, local, { clips: t.clips, index });
      }
      await invoke("put", {
        frame,
        job,
        data: canvas.toDataURL("image/jpeg", 0.97).split(",")[1],
      });
      progress(`Rendering ${frame + 1} / ${n} · ${device.name}`);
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
    device.close();
    reader.close();
    await invoke("clean", { job }).catch(() => {});
  }
}
