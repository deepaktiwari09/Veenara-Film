import { useId } from "react";
import { castPartner } from "./engine/ensemble";
import { parts } from "./engine/castOptions";
import type { Asset, Scene } from "./model";

export function PairControls({
  scene: s,
  assets,
  change,
}: {
  scene: Scene;
  assets: Asset[];
  change: (patch: Partial<Scene>) => void;
}) {
  const prefix = useId();
  const other = s.partner;
  const choices = assets.filter(
    (a) =>
      a.kind === "Character" &&
      a.scene.puppet &&
      !a.archived &&
      a.scene.actor !== s.actor,
  );
  if (!s.puppet || (!choices.length && !other)) return null;
  return (
    <fieldset>
      <legend>
        Scene partner{other ? ` · ${other.name} v${other.version}` : ""}
      </legend>
      <label htmlFor={prefix}>Second performer</label>
      <select
        id={prefix}
        value=""
        onChange={(e) => {
          const a = choices[Number(e.target.value)];
          change(
            e.target.value === "remove"
              ? { partner: undefined, interaction: "Off" }
              : {
                  partner: castPartner(a),
                  angle: "Right34",
                  direction: "Two shot",
                  interaction: "Off",
                },
          );
        }}
      >
        <option value="" disabled>
          Choose from Catalog
        </option>
        {other && <option value="remove">Remove partner</option>}
        {choices.map((a, i) => (
          <option key={i} value={i}>
            {a.name}
          </option>
        ))}
      </select>
      {other && (
        <>
          {(
            [
              ["action", parts.Action],
              ["view", parts.View],
              ["mood", parts.Mood],
              ["reaction", parts.Mood],
            ] as const
          ).map(([key, list]) => (
            <label key={key} htmlFor={prefix + key}>
              Partner {key}
              <select
                id={prefix + key}
                value={other[key] ?? ""}
                onChange={(e) =>
                  change({
                    partner: { ...other, [key]: e.target.value || undefined },
                  })
                }
              >
                {key === "reaction" && <option value="">Keep mood</option>}
                {list.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <label htmlFor={prefix + "mode"}>Interaction</label>
          <select
            id={prefix + "mode"}
            value={s.interaction ?? "Off"}
            onChange={(e) =>
              change({ interaction: e.target.value as Scene["interaction"] })
            }
          >
            {["Off", "High five", "Pass", "Catch"].map((mode) => (
              <option key={mode}>{mode}</option>
            ))}
          </select>
          {["Pass", "Catch"].includes(s.interaction ?? "") &&
            s.prop === "None" && (
              <p role="status">Select a scene prop for the exchange.</p>
            )}
          <label htmlFor={prefix + "cue"}>Start frame · {s.cue ?? 0}</label>
          <input
            id={prefix + "cue"}
            type="range"
            min={0}
            max={s.frames - 1}
            value={s.cue ?? 0}
            onChange={(e) => change({ cue: +e.target.value })}
          />
          <label htmlFor={prefix + "duration"}>
            Reach duration · {s.duration ?? 24} frames
          </label>
          <input
            id={prefix + "duration"}
            type="range"
            min={4}
            max={120}
            value={s.duration ?? 24}
            onChange={(e) => change({ duration: +e.target.value })}
          />
        </>
      )}
    </fieldset>
  );
}
