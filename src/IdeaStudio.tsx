import { useState } from "react";
import { id, type Project } from "./model";
import {
  explore,
  selectedIdea,
  type Planning,
  type Idea,
  planningSchema,
} from "./planning";
export function IdeaStudio({
  project,
  save,
}: {
  project: Project;
  save: (plan: Planning) => void;
}) {
  const blank = (): Idea => ({
    id: id(),
    topic: "",
    audience: project.profile?.audience?.slice(0, 4000) ?? "",
    creator: project.profile?.voice?.slice(0, 4000) ?? "",
    need: "",
    angle: "",
    payoff: "",
    notes: "",
  });
  const [plan, set] = useState<Planning>(project.planning ?? { ideas: [] });
  const [draft, edit] = useState<Idea>(
    () => selectedIdea(plan) ?? plan.ideas[0] ?? blank(),
  );
  const [query, search] = useState("");
  const [show, toggle] = useState(false);
  const valid = draft.topic.trim() && draft.angle.trim();
  function keep(active: boolean) {
    const ideas = plan.ideas.some((i) => i.id === draft.id)
      ? plan.ideas.map((i) => (i.id === draft.id ? draft : i))
      : [...plan.ideas, draft];
    const value = planningSchema.parse({
      ...plan,
      ideas,
      selected: active ? draft.id : plan.selected,
    });
    if (active) save(value);
    else {
      set(value);
      edit({ ...draft, id: id(), angle: "", payoff: "" });
      toggle(false);
    }
  }
  const full =
    plan.ideas.length >= 200 && !plan.ideas.some((i) => i.id === draft.id);
  return (
    <div className="cast-studio">
      <div>
        <label>
          Find ideas
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            edit(blank());
            toggle(false);
          }}
        >
          New idea
        </button>
        <p>{plan.ideas.length} / 200 · ★ Active brief</p>
        {plan.ideas
          .filter((i) =>
            Object.values(i)
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .map((i) => (
            <p key={i.id}>
              <button
                onClick={() => {
                  edit(i);
                  toggle(false);
                }}
              >
                {plan.selected === i.id ? "★ " : ""}
                {i.topic.slice(0, 40)} · {i.angle.slice(0, 62)}
              </button>
            </p>
          ))}
        <button disabled={!draft.topic.trim()} onClick={() => toggle(!show)}>
          Explore angles
        </button>
        {show &&
          explore(draft).map((v, i) => (
            <p key={i}>
              <button
                onClick={() =>
                  edit({
                    ...draft,
                    angle: v.angle.slice(0, 4000),
                    payoff: v.payoff.slice(0, 4000),
                  })
                }
              >
                {["First mistake", "What if", "Demonstration", "Two sides"][i]}
              </button>{" "}
              {v.angle}
            </p>
          ))}
      </div>
      <div>
        {(
          [
            "topic",
            "audience",
            "need",
            "creator",
            "angle",
            "payoff",
            "notes",
          ] as const
        ).map((key, i) => (
          <label key={key}>
            {
              [
                "Topic",
                "Audience persona",
                "What they want to do",
                "Creator persona",
                "Story angle",
                "Visible payoff",
                "Notes",
              ][i]
            }
            <textarea
              aria-label={key}
              rows={i < 4 ? 1 : 2}
              maxLength={4000}
              value={draft[key]}
              onChange={(e) => edit({ ...draft, [key]: e.target.value })}
            />
          </label>
        ))}
        <p>
          Keep adds a draft to this board. Save commits the board and makes the
          current idea available to Video Agent.
        </p>
        <button disabled={!valid || full} onClick={() => keep(false)}>
          Keep and explore another
        </button>
        <button disabled={!plan.ideas.length} onClick={() => save(plan)}>
          Save kept ideas
        </button>
        <button
          disabled={!valid || full}
          className="accent"
          onClick={() => keep(true)}
        >
          Save active idea
        </button>
      </div>
    </div>
  );
}
