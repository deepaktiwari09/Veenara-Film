import { useState } from "react";
import { ShotPreview } from "./ShotPreview";
import { behavior, type Scene } from "./engine/scene";
import { acting } from "./engine/behavior";
import { revise, type Clip, type Project } from "./model";
type Profile = Pick<Scene, keyof typeof behavior>;
function matching(p: Project, selected: Clip) {
  return p.timelines
    .flatMap((t) => t.clips)
    .filter(
      (c) =>
        c !== selected &&
        !c.media &&
        c.scene.actor === selected.scene.actor &&
        !c.locks.includes("Performance"),
    );
}
export function direct(p: Project, c: Clip, patch: Profile, all: boolean) {
  revise(c, patch, "Acting Studio");
  if (all) {
    const { personality, responsiveness } = c.scene;
    for (const other of matching(p, c))
      if (
        other.scene.personality !== personality ||
        other.scene.responsiveness !== responsiveness
      )
        revise(other, { personality, responsiveness }, "Match personality");
  }
}
export function ActingStudio({
  project,
  clip,
  frame,
  apply,
}: {
  project: Project;
  clip: Clip;
  frame: number;
  apply: (patch: Profile, all: boolean) => void;
}) {
  const [at, seek] = useState(frame),
    [draft, set] = useState<Profile>({}),
    [all, sync] = useState(false);
  const s = { ...clip.scene, ...draft },
    count = matching(project, clip).length;
  return (
    <div className="cast-studio">
      <div>
        <ShotPreview scene={s} at={at} seek={seek} />
        <p>
          {s.actor} · {acting(s, at).mood}
        </p>
      </div>
      <div>
        {(["personality", "attention", "stimulus"] as const).map((k) => {
          const options = behavior[k].unwrap().options;
          return (
            <label key={k}>
              {k}
              <select
                aria-label={k}
                value={s[k] ?? options[0]}
                onChange={(e) => set({ ...draft, [k]: e.target.value })}
              >
                {options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          );
        })}
        <label>
          Response · {Math.round(100 * (s.responsiveness ?? 1))}%
          <input
            type="range"
            min="0"
            max="1"
            step=".05"
            value={s.responsiveness ?? 1}
            onChange={(e) => set({ ...draft, responsiveness: +e.target.value })}
          />
        </label>
        <button onClick={() => set({ ...draft, reactionFrame: at })}>
          Cue at playhead
        </button>
        <p>
          Stimulus on source frame {s.reactionFrame ?? 0}. Reaction timing and
          body language follow personality.
        </p>
        <label>
          Match {count} other unlocked shots of {s.actor}
          <input
            type="checkbox"
            disabled={!count}
            checked={all}
            onChange={(e) => sync(e.target.checked)}
          />
        </label>
        <p>
          Matching shares personality and response only. Each shot keeps its own
          attention and cue.
        </p>
        <button className="accent" onClick={() => apply(draft, all)}>
          Apply acting
        </button>
      </div>
    </div>
  );
}
