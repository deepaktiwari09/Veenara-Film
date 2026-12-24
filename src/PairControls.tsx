import { useId } from "react";
import { castPartner, supporting, relayPlan } from "./engine/ensemble";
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
  const group = s.ensemble ?? [];
  const route = relayPlan(s);
  if (!s.puppet || (!choices.length && !other && !group.length)) return null;
  function edit(i: number, patch: Partial<(typeof group)[number]>) {
    change({
      ensemble: group.map((a, j) => (i === j ? { ...a, ...patch } : a)),
    });
  }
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
          <option
            key={i}
            value={i}
            disabled={group.some((b) => b.asset === a.id)}
          >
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
      <fieldset>
        <legend>Supporting cast · {group.length}/32</legend>
        <label>
          Add performer
          <select
            value=""
            disabled={group.length >= 32}
            onChange={(e) =>
              change({
                ensemble: [
                  ...group,
                  supporting(choices[+e.target.value], group.length),
                ],
              })
            }
          >
            <option value="" disabled>
              Choose from Catalog
            </option>
            {choices.map((a, i) => (
              <option
                key={a.id}
                value={i}
                disabled={
                  other?.asset === a.id || group.some((b) => b.asset === a.id)
                }
              >
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {group.map((a, i) => (
          <details key={a.asset ?? i}>
            <summary>
              {a.name} · v{a.version}
            </summary>
            {(
              [
                ["action", parts.Action],
                ["view", parts.View],
                ["mood", parts.Mood],
                ["reaction", parts.Mood],
              ] as const
            ).map(([k, list]) => (
              <label key={k}>
                {k}
                <select
                  value={a[k] ?? ""}
                  onChange={(e) =>
                    edit(i, { [k]: e.target.value || undefined })
                  }
                >
                  {k === "reaction" && <option value="">Keep mood</option>}
                  {list.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            {(["x", "travel", "size", "reactionFrame"] as const).map((k) => (
              <label key={k}>
                {k} · {a[k] ?? "Contact"}
                <input
                  type="range"
                  min={k === "size" ? 0.2 : k === "reactionFrame" ? 0 : -1600}
                  max={
                    k === "size"
                      ? 1.5
                      : k === "reactionFrame"
                        ? s.frames - 1
                        : 1600
                  }
                  step={k === "size" ? 0.01 : 1}
                  value={
                    a[k] ??
                    Math.min(s.frames - 1, (s.cue ?? 0) + (s.duration ?? 24))
                  }
                  onChange={(e) => edit(i, { [k]: +e.target.value })}
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={a.front}
                onChange={(e) => edit(i, { front: e.target.checked })}
              />{" "}
              Foreground
            </label>
            <fieldset>
              <legend>Prop relay</legend>
              <input
                type="checkbox"
                id={`${prefix}-catch-${i}`}
                checked={a.receiveAt !== undefined}
                onChange={(e) =>
                  edit(i, {
                    receiveAt: e.target.checked
                      ? Math.min(
                          s.frames - 1,
                          (route.at(-1)?.land ??
                            (s.cue ?? 0) + (s.duration ?? 24)) + 26,
                        )
                      : undefined,
                  })
                }
              />
              <label htmlFor={`${prefix}-catch-${i}`}>
                Catch the scene prop
              </label>
              {a.receiveAt !== undefined && (
                <>
                  <label htmlFor={`${prefix}-land-${i}`}>
                    Catch frame · {a.receiveAt}
                  </label>
                  <input
                    type="range"
                    id={`${prefix}-land-${i}`}
                    min={0}
                    max={s.frames - 1}
                    value={a.receiveAt}
                    onChange={(e) => edit(i, { receiveAt: +e.target.value })}
                  />
                  <label htmlFor={`${prefix}-air-${i}`}>
                    Flight frames · {a.airtime ?? 18}
                  </label>
                  <input
                    type="range"
                    id={`${prefix}-air-${i}`}
                    min={4}
                    max={90}
                    value={a.airtime ?? 18}
                    onChange={(e) => edit(i, { airtime: +e.target.value })}
                  />
                  <p role="status">
                    {route.some((r) => r.i === i)
                      ? `Release at frame ${a.receiveAt - (a.airtime ?? 18)}`
                      : "Inactive. Choose Pass or Catch with a scene prop. Allow four frames after the last catch before release."}
                  </p>
                </>
              )}
            </fieldset>
            <button
              type="button"
              onClick={() =>
                change({ ensemble: group.filter((_, j) => i !== j) })
              }
            >
              Remove {a.name}
            </button>
          </details>
        ))}
      </fieldset>
    </fieldset>
  );
}
