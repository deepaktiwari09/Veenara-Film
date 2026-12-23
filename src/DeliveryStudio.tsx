import { useState } from "react";
import { delivery, presets } from "./delivery";
import { enqueue } from "./Recovery";
import type { Timeline } from "./model";
import type { RenderQueue } from "./renderQueue";
import type { Backend } from "./skia";
export function DeliveryStudio({
  all,
  ti,
  slot,
  queue,
  backend,
}: {
  all: Timeline[];
  ti: number;
  slot: number;
  queue: RenderQueue;
  backend: Backend;
}) {
  const [chosen, set] = useState([ti]),
    [settings, change] = useState(presets["Web HD"]),
    [message, say] = useState(""),
    [busy, lock] = useState(false);
  async function submit() {
    let count = 0;
    lock(true);
    try {
      const spec = delivery.parse(settings);
      for (const index of chosen) {
        await enqueue(queue, {
          slot,
          backend,
          stamp: new Date().toISOString(),
          timeline: structuredClone(all[index]),
          delivery: spec,
        });
        count++;
      }
      say(`${count} deliveries queued`);
    } catch (e) {
      say(`${count} queued · ${e}`);
    } finally {
      lock(false);
    }
  }
  return (
    <details>
      <summary>Delivery Studio</summary>
      <fieldset disabled={busy}>
        {Object.entries(presets).map(([name, s]) => (
          <button key={name} onClick={() => change(s)}>
            {name}
          </button>
        ))}
        <label>
          Video codec
          <select
            aria-label="Delivery codec"
            value={settings.codec}
            onChange={(e) =>
              change({
                ...settings,
                codec: delivery.shape.codec.parse(e.target.value),
              })
            }
          >
            <option value="h264">H.264 · MP4 / AAC</option>
            <option value="hevc">HEVC · MP4 / AAC</option>
            <option value="vp9">VP9 · WebM / Opus</option>
          </select>
        </label>
        {(["video", "audio"] as const).map((k) => (
          <label key={k}>
            {k} kb/s
            <input
              type="number"
              min={k === "audio" ? 64 : 250}
              max={k === "audio" ? 320 : 150000}
              value={settings[k]}
              onChange={(e) => change({ ...settings, [k]: +e.target.value })}
            />
          </label>
        ))}
        {all.map((t, i) => (
          <label key={i}>
            <input
              type="checkbox"
              aria-label={"Deliver " + i}
              checked={chosen.includes(i)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...chosen, i]
                    : chosen.filter((v) => v !== i),
                )
              }
            />
            {t.name}
          </label>
        ))}
        <button
          disabled={!chosen.length || !delivery.safeParse(settings).success}
          onClick={() => void submit()}
        >
          Queue deliveries
        </button>
        <p role="status">{message}</p>
      </fieldset>
    </details>
  );
}
