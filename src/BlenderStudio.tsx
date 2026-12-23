import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { exchange, returnCamera } from "./blender";
import {
  id,
  length,
  sizes,
  type Timeline,
  type Clip,
  type Scene,
} from "./model";
export function BlenderStudio({
  c,
  ratio,
  apply,
  importVideo,
}: {
  c: Clip;
  ratio: Timeline["ratio"];
  apply: (s: Partial<Scene>) => void;
  importVideo: (file: File) => void;
}) {
  const [exe, path] = useState(
      localStorage.getItem("studio.blender") || "blender",
    ),
    [source, load] = useState(""),
    [count, limit] = useState(Math.min(90, length(c))),
    [busy, lock] = useState(false),
    [message, say] = useState(""),
    [result, set] = useState<{
      project: string;
      camera: unknown;
      video?: string;
    }>();
  async function run(render: boolean) {
    lock(true);
    say("Running Blender…");
    set(undefined);
    try {
      const [w, h] = sizes[ratio],
        k = 640 / Math.max(w, h);
      const data = {
        frames: exchange(c, ratio, count),
        width: 2 * Math.round((w * k) / 2),
        height: 2 * Math.round((h * k) / 2),
        coat: c.scene.coat,
        skin: c.scene.skin,
        glow: c.scene.glow,
        prop: c.scene.prop !== "None",
        render,
      };
      localStorage.setItem("studio.blender", exe);
      const r = await invoke<NonNullable<typeof result>>("blender_job", {
        job: id(),
        exe,
        source,
        data,
      });
      set(r);
      say(
        render ? "Rendered MP4 and editable project" : "Saved editable project",
      );
    } catch (e) {
      say(String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <p>
        Leave project blank to build a 3D blocking scene with baked Studio
        camera motion. An existing .blend uses its own scene and camera. Outputs
        go to Documents → Video Agent Studio.
      </p>
      <label>
        Blender executable
        <input
          aria-label="Blender executable"
          value={exe}
          onChange={(e) => path(e.target.value)}
        />
      </label>
      <label>
        Source .blend
        <input
          aria-label="Blend source"
          value={source}
          onChange={(e) => load(e.target.value)}
        />
      </label>
      <label>
        Frames
        <input
          aria-label="Frames"
          type="number"
          min={1}
          max={Math.min(1800, length(c))}
          value={count}
          onChange={(e) => limit(+e.target.value)}
        />
      </label>
      <button onClick={() => void run(false)}>Save Blender project</button>
      <button onClick={() => void run(true)}>Render in Blender</button>
      <p role="status">{message}</p>
      {result && (
        <>
          <input aria-label="Blend output" readOnly value={result.project} />
          {result.camera != null && (
            <button
              disabled={!!c.media || c.locks.includes("Camera")}
              onClick={() => apply(returnCamera(result.camera, ratio))}
            >
              Apply opening orthographic camera
            </button>
          )}
          {result.video && (
            <button
              onClick={() =>
                importVideo(
                  new File(
                    [
                      Uint8Array.from(atob(result.video!), (v) =>
                        v.charCodeAt(0),
                      ),
                    ],
                    "Blender shot.mp4",
                    { type: "video/mp4" },
                  ),
                )
              }
            >
              Import Blender render
            </button>
          )}
        </>
      )}
    </fieldset>
  );
}
