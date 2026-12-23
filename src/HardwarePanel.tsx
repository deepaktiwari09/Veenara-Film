import { useState } from "react";
import { hardware, profiles, selected } from "./hardware";
import { renderer, type Backend } from "./skia";
import { defaults } from "./model";
import { cache } from "./smartCache";
export function HardwarePanel({
  activate,
}: {
  activate: (backend: Backend) => void;
}) {
  const [info, set] = useState(hardware),
    [result, show] = useState(""),
    [busy, lock] = useState(false);
  async function detect() {
    lock(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 360;
      const device = await renderer(canvas, "Skia Auto");
      try {
        device.draw(defaults, 0);
        const data = canvas.getContext("2d")!.getImageData(0, 0, 640, 360).data;
        if (!data.some((v, i) => i % 4 === 3 && v))
          throw Error("Blank surface");
        const backend =
          device.name === "Skia WebGL"
            ? "Skia Auto"
            : device.name === "Skia CPU"
              ? "Skia CPU"
              : "Canvas";
        activate(backend);
        show(`Verified ${device.name} · 640 × 360 test frame`);
      } finally {
        device.close();
      }
    } catch (e) {
      show(String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset>
      <legend>Hardware optimization</legend>
      <p>
        {info.cores} logical processors ·{" "}
        {info.gb ? `${info.gb} GiB reported` : "Memory size unavailable"}
      </p>
      <label>
        Scheduling
        <select
          aria-label="Scheduling"
          value={selected()}
          onChange={(e) => {
            localStorage.setItem("studio.performance", e.target.value);
            const next = hardware();
            set(next);
            cache.resize(next.memory);
          }}
        >
          {profiles.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <p aria-label="Budgets">
        Up to {info.threads} encoder threads · {info.memory} MiB cache ·{" "}
        {info.proxy} MiB new proxies · {info.slice} ms render yield interval
      </p>
      <button disabled={busy} onClick={() => void detect()}>
        Detect and activate renderer
      </button>
      <p role="status">{busy ? "Testing surface…" : result}</p>
    </fieldset>
  );
}
