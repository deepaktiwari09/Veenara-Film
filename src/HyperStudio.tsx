import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import gsap from "gsap/dist/gsap.min.js?raw";
import { explainer, hyperProject } from "./hyper";
import { graphic, type Graphic } from "./engine/graphics";
import { id, total, type Timeline } from "./model";
import { GraphicsLayer } from "./GraphicsStudio";
export function HyperStudio({
  t,
  save,
}: {
  t: Timeline;
  save: (items: Graphic[]) => void;
}) {
  const [items, set] = useState(() =>
      t.graphics?.length ? t.graphics : explainer(t),
    ),
    [frame, seek] = useState(0),
    [status, say] = useState("");
  async function publish() {
    try {
      const project = hyperProject(t, items);
      say(
        await invoke<string>("hyper_project", { job: id(), ...project, gsap }),
      );
    } catch (e) {
      say(String(e));
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <div
          style={{
            maxWidth: t.ratio === "9:16" ? 235 : 440,
            background: "#0b1020",
          }}
        >
          <GraphicsLayer items={items} frame={frame} ratio={t.ratio} />
        </div>
        <label>
          Studio preview · F{frame}
          <input
            type="range"
            min={0}
            max={total(t.clips) - 1}
            value={frame}
            onChange={(e) => seek(+e.target.value)}
          />
        </label>
        <button onClick={() => set(explainer(t))}>Explain shots</button>
        <button disabled={!t.graphics?.length} onClick={() => set(t.graphics!)}>
          Timeline graphics
        </button>
        <label>
          Reuse graphics.json
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file)
                try {
                  set(
                    graphic
                      .array()
                      .min(1)
                      .max(500)
                      .parse(JSON.parse(await file.text())),
                  );
                } catch (e) {
                  say(String(e));
                }
            }}
          />
        </label>
        <button onClick={() => save(items)}>Replace timeline graphics</button>
        <button onClick={() => void publish()}>
          Export HyperFrames project
        </button>
        <p role="status">{status}</p>
      </div>
      <div>
        {items.map((g, i) => (
          <fieldset key={i}>
            <button
              onClick={() =>
                seek(
                  Math.min(
                    total(t.clips) - 1,
                    g.at + Math.min(12, g.frames - 1),
                  ),
                )
              }
            >
              F{g.at} · {g.kind}
            </button>
            {(["text", "subtitle"] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  maxLength={k === "text" ? 140 : 160}
                  value={g[k]}
                  onChange={(e) =>
                    set(
                      items.map((a, j) =>
                        i === j ? { ...a, [k]: e.target.value } : a,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </div>
  );
}
