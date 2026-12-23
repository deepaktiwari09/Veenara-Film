import { useState } from "react";
import type { Project } from "./model";
import { episodeBrief, type Series } from "./series";
const blank = () => ({ name: "", arc: "", episodes: [] });
export function SeriesStudio({
  project: p,
  save,
}: {
  project: Project;
  save: (plan: Series, link?: [number, number]) => void;
}) {
  const [plan, set] = useState<Series>(
    p.planning?.seriesPlan ?? {
      universe: p.series?.slice(0, 8000) ?? "",
      seasons: [blank()],
    },
  );
  const [i, season] = useState(0),
    [j, episode] = useState(0),
    [name, rename] = useState("");
  const s = plan.seasons[i],
    e = s?.episodes[j];
  const roster = new Set([
    ...p.timelines.flatMap((t) =>
      t.clips.filter((c) => !c.media).map((c) => c.scene.actor),
    ),
    ...p.assets
      .filter((a) => a.kind === "Character" && !a.archived)
      .map((a) => a.scene.actor),
    ...plan.seasons.flatMap((s) => s.episodes.flatMap((e) => e.cast)),
  ]);
  function change(patch: Partial<typeof s>) {
    set({
      ...plan,
      seasons: plan.seasons.map((a, n) => (i === n ? { ...a, ...patch } : a)),
    });
  }
  function update(patch: Partial<typeof e>) {
    change({
      episodes: s.episodes.map((a, n) => (j === n ? { ...a, ...patch } : a)),
    });
  }
  return (
    <div className="cast-studio">
      <div>
        <label>
          Shared universe
          <textarea
            aria-label="Universe"
            rows={4}
            maxLength={8000}
            value={plan.universe}
            onChange={(e) => set({ ...plan, universe: e.target.value })}
          />
        </label>
        <button
          disabled={plan.seasons.length >= 50}
          onClick={() => {
            season(plan.seasons.length);
            episode(0);
            set({ ...plan, seasons: [...plan.seasons, blank()] });
          }}
        >
          Add season
        </button>
        {s && (
          <>
            <label>
              Season
              <select
                value={i}
                onChange={(e) => {
                  season(+e.target.value);
                  episode(0);
                }}
              >
                {plan.seasons.map((v, k) => (
                  <option key={k} value={k}>
                    {k + 1} · {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Season name
              <input
                aria-label="Season name"
                maxLength={100}
                value={s.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              Season arc
              <textarea
                aria-label="Arc"
                maxLength={4000}
                value={s.arc}
                onChange={(e) => change({ arc: e.target.value })}
              />
            </label>
            <button
              disabled={s.episodes.length >= 100}
              onClick={() => {
                episode(s.episodes.length);
                change({
                  episodes: [
                    ...s.episodes,
                    { title: "", premise: "", consequence: "", cast: [] },
                  ],
                });
              }}
            >
              Add episode
            </button>
            {s.episodes.map((a, k) => (
              <p key={k}>
                <button aria-pressed={j === k} onClick={() => episode(k)}>
                  {k + 1} · {a.title || "Untitled"}{" "}
                  {a.timeline !== undefined ? "· Linked" : ""}
                </button>
              </p>
            ))}
          </>
        )}
      </div>
      <div>
        {e && (
          <>
            <p>
              Previous consequence:{" "}
              {episodeBrief(plan, i, j).previous || "None"}
            </p>
            <label>
              Title
              <input
                aria-label="Episode title"
                maxLength={80}
                value={e.title}
                onChange={(a) => update({ title: a.target.value })}
              />
            </label>
            <label>
              Premise
              <textarea
                aria-label="Premise"
                maxLength={4000}
                value={e.premise}
                onChange={(a) => update({ premise: a.target.value })}
              />
            </label>
            <label>
              Consequence
              <textarea
                aria-label="Consequence"
                maxLength={4000}
                value={e.consequence}
                onChange={(a) => update({ consequence: a.target.value })}
              />
            </label>
            <h4>Recurring cast</h4>
            {[...roster].map((actor) => (
              <label key={actor}>
                {actor}
                <input
                  type="checkbox"
                  checked={e.cast.includes(actor)}
                  disabled={!e.cast.includes(actor) && e.cast.length >= 40}
                  onChange={(a) =>
                    update({
                      cast: a.target.checked
                        ? [...e.cast, actor]
                        : e.cast.filter((n) => n !== actor),
                    })
                  }
                />
              </label>
            ))}
            <input
              placeholder="New actor"
              maxLength={48}
              value={name}
              onChange={(a) => rename(a.target.value)}
            />
            <button
              disabled={
                !name.trim() ||
                e.cast.length >= 40 ||
                e.cast.includes(name.trim())
              }
              onClick={() => {
                update({ cast: [...e.cast, name.trim()] });
                rename("");
              }}
            >
              Add actor
            </button>
            {e.timeline !== undefined ? (
              <p>Timeline: {p.timelines[e.timeline]?.name}</p>
            ) : (
              <button
                disabled={!e.title.trim() || p.locks?.includes("Sequence")}
                onClick={() => save(plan, [i, j])}
              >
                Create episode timeline
              </button>
            )}
          </>
        )}
        <button className="accent" onClick={() => save(plan)}>
          Save series
        </button>
      </div>
    </div>
  );
}
