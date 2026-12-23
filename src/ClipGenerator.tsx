import { useEffect, useState } from "react";
import { engines } from "./engines";
import { context, type Results } from "./sdk";
import { sizes, total, type Asset, type Clip, type Timeline } from "./model";
import { ShotPreview } from "./ShotPreview";
export function ClipGenerator({
  timeline,
  assets,
  insert,
}: {
  timeline: Timeline;
  assets: Asset[];
  insert: (shot: Clip) => void;
}) {
  const [prompt, write] = useState(""),
    [selected, pick] = useState<Asset[]>([]),
    [at, seek] = useState(0);
  const [w, h] = sizes[timeline.ratio];
  const [result, set] = useState<Results["generate"]>();
  useEffect(() => {
    const controller = new AbortController();
    set(undefined);
    const timeout = setTimeout(
      () =>
        void engines
          .execute(
            "generate",
            "studio.shot",
            { prompt, timeline, assets, selected },
            context(controller.signal),
          )
          .then((r) => {
            if (!controller.signal.aborted) set(r);
          })
          .catch(() => {}),
      100,
    );
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [prompt, timeline, assets, selected]);
  const scene = result?.shot.scene;
  const full = scene && total(timeline.clips) + scene.frames > 18000;
  return (
    <div className="cast-studio">
      <div>
        {scene && (
          <>
            <ShotPreview
              scene={scene}
              at={Math.min(at, scene.frames - 1)}
              seek={seek}
              aspect={w / h}
            />
            <p>
              {scene.actor} · {scene.setting} · {scene.prop} · {scene.frames}{" "}
              frames
            </p>
            <p>
              Project assets:{" "}
              {result.used.map((a) => a.name).join(", ") || "None"}
            </p>
          </>
        )}
      </div>
      <div>
        <label>
          Describe a clip
          <textarea
            aria-label="Description"
            rows={5}
            maxLength={4000}
            value={prompt}
            onChange={(e) => {
              write(e.target.value);
              seek(0);
            }}
            placeholder={
              "Kai runs left through a rainy forest, holding a lantern. Follow for 4 seconds. “Wait!”"
            }
          />
        </label>
        <p>
          Local keyword matching uses cast names, scenery, props, motion,
          framing, seconds and quoted speech. Name a project asset or pin one
          per group. Pinned groups override prompt settings.
        </p>
        {assets
          .filter((a) => !a.archived && !a.media && a.kind !== "Sound")
          .map((a, i) => (
            <label key={i}>
              {a.kind} · {a.name}
              <input
                type="checkbox"
                checked={selected.includes(a)}
                onChange={(e) =>
                  pick([
                    ...selected.filter((v) => v.kind !== a.kind),
                    ...(e.target.checked ? [a] : []),
                  ])
                }
              />
            </label>
          ))}
        <p role="status">
          {!scene
            ? "Check duration or asset compatibility."
            : full
              ? "The cut would exceed ten minutes."
              : ""}
        </p>
        <button
          className="accent"
          disabled={!prompt.trim() || !result || full}
          onClick={() => result && insert(result.shot)}
        >
          Insert generated clip
        </button>
      </div>
    </div>
  );
}
