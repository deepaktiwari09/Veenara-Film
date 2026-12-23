import { useState } from "react";
import { groups, type Group, type Project, type Timeline } from "./model";
export function ComponentLocks({
  project,
  timeline,
  index,
  save,
}: {
  project: Project;
  timeline: Timeline;
  index: number;
  save: (locks: Group[][]) => void;
}) {
  const [locks, set] = useState(() => timeline.clips.map((c) => c.locks)),
    [all, batch] = useState(false);
  function toggle(group: Group, enabled: boolean) {
    set(
      locks.map((row, i) => {
        if (!all && i !== index) return row;
        if (
          timeline.clips[i].media &&
          !["Timing", "Audio", "Story"].includes(group)
        )
          return row;
        return enabled
          ? [...new Set([...row, group])]
          : row.filter((g) => g !== group);
      }),
    );
  }
  return (
    <>
      <p>
        {timeline.clips[index].scene.title} · Project locks are inherited from
        Memory.
      </p>
      <label>
        Apply changes across timeline
        <input
          type="checkbox"
          checked={all}
          onChange={(e) => batch(e.target.checked)}
        />
      </label>
      {(Object.keys(groups) as Group[]).map((g) => {
        const inherited = project.locks?.includes(g);
        const rows = locks.filter(
          (_, i) =>
            (all || i === index) &&
            (!timeline.clips[i].media ||
              ["Timing", "Audio", "Story"].includes(g)),
        );
        const count = rows.filter((row) => row.includes(g)).length;
        return (
          <label key={g}>
            {g} · {inherited ? "Project" : `${count} / ${rows.length}`}
            <input
              aria-label={g}
              type="checkbox"
              ref={(el) => {
                if (el)
                  el.indeterminate =
                    !inherited && count > 0 && count < rows.length;
              }}
              disabled={inherited || !rows.length}
              checked={!!inherited || (!!rows.length && count === rows.length)}
              onChange={(e) => toggle(g, e.target.checked)}
            />
          </label>
        );
      })}
      <button className="accent" onClick={() => save(locks)}>
        Save component locks
      </button>
    </>
  );
}
