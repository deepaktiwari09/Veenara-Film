import { Timeline, locate, total, sizes } from "./model";
import { invoke } from "@tauri-apps/api/core";
import { Reader, mix } from "./media";

import { draw } from "./canvas";
import { sound } from "./engine/sound";
import { compile } from "./runtimeBridge";
export { draw, sound };
export async function render(
  timeline: Timeline,
  progress: (value: string) => void,
  signal: AbortSignal,
) {
  const t = compile(timeline),
    job = crypto.randomUUID(),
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
