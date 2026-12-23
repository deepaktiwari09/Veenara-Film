import { Timeline, locate, total, sizes } from "./model";
import { invoke } from "@tauri-apps/api/core";
import { Reader, mix } from "./media";

import { draw } from "./canvas";
import { composite, exposureBase } from "./transition";
import { sound } from "./engine/sound";
import { compile } from "./runtimeBridge";
import { renderer, type Backend } from "./skia";
import { FrameCache, frameKey } from "./regeneration";
const cache = new FrameCache();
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
  let reused = 0;
  try {
    for (let frame = 0; frame < n; frame++) {
      signal.throwIfAborted();
      const { c, local, index } = locate(t.clips, frame);
      const key = frameKey(
        { clips: t.clips, index },
        local,
        t.ratio,
        device.name,
      );
      let data = cache.get(key);
      if (data) reused++;
      else {
        if (c.media) await reader.frame(canvas, c.media.key, local);
        else {
          device.draw(exposureBase(c.scene), local);
          composite(canvas, c.scene, local, { clips: t.clips, index });
        }
        data = canvas.toDataURL("image/jpeg", 0.97).split(",")[1];
        cache.put(key, data);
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
    const bytes = await mix(t, sound(t)),
      chunks = [];
    for (let i = 0; i < bytes.length; i += 24576)
      chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
    await invoke("put", { job, frame: -1, data: chunks.join("") });
    signal.throwIfAborted();
    progress("Encoding and verifying…");
    const path = await invoke<string>("finish", { job, frames: n });
    return `${reused} frames reused · ${path}`;
  } finally {
    device.close();
    reader.close();
    await invoke("clean", { job }).catch(() => {});
  }
}
