import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { chapters } from "./large";
import { render } from "./render";
import { id, type Timeline } from "./model";
import type { RenderQueue } from "./renderQueue";
import type { Backend } from "./skia";
export function LongForm({
  all,
  queue,
  backend,
}: {
  all: Timeline[];
  queue: RenderQueue;
  backend: Backend;
}) {
  const [order, set] = useState<number[]>([]);
  let plan: ReturnType<typeof chapters> = [],
    error = "";
  try {
    plan = chapters(all, order);
  } catch (e) {
    error = String(e);
  }
  function submit() {
    const snapshot = structuredClone(plan);
    queue.add(`Long form · ${plan.length} chapters`, async (control) => {
      const names: string[] = [],
        counts: number[] = [];
      for (const [i, { t, count }] of snapshot.entries()) {
        await control.checkpoint();
        const progress = (s: string) =>
          control.progress(`Chapter ${i + 1}/${snapshot.length} · ${s}`);
        const result = await render(
          t,
          progress,
          control.signal,
          backend,
          false,
          undefined,
          { ...control, progress, encoding: () => {} },
        );
        names.push(result.split(/[\\/]/).at(-1)!);
        counts.push(count);
      }
      await control.checkpoint();
      control.encoding();
      control.progress("Joining and verifying chapters…");
      return invoke<string>("join_chapters", { names, counts, job: id() });
    });
  }
  return (
    <details>
      <summary>Long-form master</summary>
      <p>
        Add chapters in playback order. Individual MP4s are retained alongside
        the joined master.
      </p>
      <select
        aria-label="Add chapter"
        value=""
        onChange={(e) => set([...order, +e.target.value])}
      >
        <option disabled value="">
          Add timeline…
        </option>
        {all.map((t, i) => (
          <option key={i} value={i}>
            {t.name} · {t.ratio}
          </option>
        ))}
      </select>
      {order.map((j, i) => (
        <div key={i}>
          {i + 1}. {all[j].name} {plan[i] && `· F${plan[i].start}`}{" "}
          <button onClick={() => set(order.filter((_, k) => k !== i))}>
            Remove
          </button>
        </div>
      ))}
      <p>{error || `${plan.reduce((n, a) => n + a.count, 0)} frames`}</p>
      <button disabled={!!error} onClick={submit}>
        Queue long-form master
      </button>
    </details>
  );
}
