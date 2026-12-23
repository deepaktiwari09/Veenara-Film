import { useState } from "react";
import { sizes, type Timeline } from "./model";
import { adapt, framingPatch, strategies, type Strategy } from "./reframe";
import { ShotPreview } from "./ShotPreview";
export function ReframeStudio({
  timeline: t,
  index,
  locked,
  apply,
}: {
  timeline: Timeline;
  index: number;
  locked: boolean;
  apply: (copy: Timeline) => void;
}) {
  const [ratio, format] = useState<Timeline["ratio"]>(
    t.ratio === "9:16" ? "16:9" : "9:16",
  );
  const [strategy, choose] = useState<Strategy>(
    locked ? "Keep cameras" : "Auto",
  );
  const [name, rename] = useState(""),
    [shot, select] = useState(index),
    [at, seek] = useState(0);
  const c = t.clips[shot],
    patch = framingPatch(c, ratio, strategy, locked);
  const [w, h] = sizes[ratio],
    title = name.trim() || `${t.name} · ${ratio}`;
  const count = t.clips.filter(
    (c) => framingPatch(c, ratio, strategy, locked).direction,
  ).length;
  return (
    <div className="cast-studio">
      <div>
        {c.media ? (
          <img
            src={c.media.thumb}
            style={{
              width: "100%",
              aspectRatio: `${w}/${h}`,
              objectFit: "contain",
              background: "black",
            }}
            alt={c.media.name}
          />
        ) : (
          <ShotPreview
            key={shot}
            scene={{ ...c.scene, ...patch }}
            at={at}
            sourceFrame={at + c.start}
            frameCount={c.end - c.start}
            seek={seek}
            aspect={w / h}
          />
        )}
        <p>
          {w} × {h} · {patch.direction ?? "Original framing"}
        </p>
      </div>
      <div>
        <label>
          Preview shot
          <select
            aria-label="Preview shot"
            value={shot}
            onChange={(e) => {
              seek(0);
              select(+e.target.value);
            }}
          >
            {t.clips.map((v, i) => (
              <option key={v.id} value={i}>
                {i + 1} · {v.scene.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Output ratio
          <select
            aria-label="Output ratio"
            value={ratio}
            onChange={(e) => format(e.target.value as Timeline["ratio"])}
          >
            {Object.keys(sizes).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Recompose
          <select
            aria-label="Recompose"
            disabled={locked}
            value={strategy}
            onChange={(e) => choose(e.target.value as Strategy)}
          >
            {strategies.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          New timeline
          <input
            value={name}
            placeholder={title}
            maxLength={120}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <p>
          Reframe {count} of {t.clips.length} shots. Imported media and camera
          locks keep their framing. Use Keep cameras to retain continuous
          flights.
        </p>
        <button
          className="accent"
          onClick={() => apply(adapt(t, ratio, strategy, locked, title))}
        >
          Create adaptation
        </button>
      </div>
    </div>
  );
}
