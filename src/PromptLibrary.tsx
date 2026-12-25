import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  Star,
  X,
  Plus,
  Orbit,
  Ship,
  Building2,
  Trees,
  Search,
  ScanFace,
  Flashlight,
  Clock,
  Drama,
  Magnet,
  Bike,
  Swords,
  Trophy,
  Mountain,
  Flame,
  Mail,
  Brain,
  Landmark,
  MountainSnow,
  Wallet,
  Bird,
  Package,
  Newspaper,
  Croissant,
  Timer,
  Bot,
  Watch,
  Waves,
  Clapperboard,
} from "lucide-react";
import { z } from "zod";
import {
  briefSchema,
  casts,
  categories,
  levels,
  fromProject,
  promptFor,
  templates,
  type Brief,
} from "./briefs";
import { ratios } from "./engine/scene";
import type { Project } from "./model";
import "./prompts.css";

const featured = ["siege", "clues", "memory", "sitcom", "incident", "letter"];
const media = new Map([
  [
    "siege",
    {
      title: "Ash Crown",
      image: new URL("./templateMedia/siege.jpg", import.meta.url).href,
      clip: new URL("./templateMedia/siege.mp4", import.meta.url).href,
    },
  ],
  [
    "fords",
    {
      title: "Three Fords",
      image: new URL("./templateMedia/fords.jpg", import.meta.url).href,
      clip: new URL("./templateMedia/fords.mp4", import.meta.url).href,
    },
  ],
]);
const experimental = new Set([
  "clues",
  "mirror",
  "ward",
  "clock",
  "sitcom",
  "letter",
  "prices",
  "incident",
  "shortcut",
  "facts",
]);
function status(b: Brief) {
  if (!templates.some((t) => t.id === b.id)) return "Custom";
  return media.has(b.id)
    ? "Demonstrated"
    : experimental.has(b.id)
      ? "Experimental"
      : "Concept";
}
const icons = [
  Clapperboard,
  Clapperboard,
  Orbit,
  Ship,
  Building2,
  Trees,
  Search,
  ScanFace,
  Flashlight,
  Clock,
  Drama,
  Magnet,
  Bike,
  Swords,
  Trophy,
  Mountain,
  Flame,
  Mail,
  Brain,
  Landmark,
  MountainSnow,
  Wallet,
  Bird,
  Package,
  Newspaper,
  Croissant,
  Timer,
  Bot,
  Watch,
  Waves,
];
function Artwork({ brief }: { brief: Brief }) {
  const still = media.get(brief.id);
  if (still) return <img className="prompt-art" alt="" src={still.image} />;
  const i = templates.findIndex((t) => t.id === brief.id),
    Icon = icons[i] ?? Clapperboard;
  return (
    <span
      className="prompt-art"
      style={{ color: `hsl(${(i + 1) * 137} 85% 75%)` }}
      aria-hidden="true"
    >
      <Icon strokeWidth={1.2} />
    </span>
  );
}
const key = "studio.promptLibrary.v1";
const savedSchema = z.object({
  favorites: z.array(z.string()),
  custom: z.array(briefSchema),
});
type Saved = z.infer<typeof savedSchema>;
const changed = "studio:templates-changed";
export function DraftSound({
  value,
  change,
}: {
  value: Brief["audio"];
  change: (mode: NonNullable<Brief["audio"]>) => void;
}) {
  return (
    <label>
      Live Draft audio{" "}
      <select
        value={value ?? "Full"}
        onChange={(e) => change(e.target.value as NonNullable<Brief["audio"]>)}
      >
        <option value="Full">Voices + effects</option>
        <option value="Speech">Voices only</option>
        <option value="Effects">Effects only</option>
        <option value="Off">Off · add manually</option>
      </select>
    </label>
  );
}
export function createTemplate(input: Partial<Brief>) {
  const brief = briefSchema.strict().parse({
    category: "Storytelling",
    cast: "Small cast",
    level: "Medium",
    seconds: 60,
    ratio: "16:9",
    direction: "",
    check: "",
    style: "",
    language: "",
    ...input,
    id: crypto.randomUUID(),
  });
  const raw = localStorage.getItem(key);
  const saved =
    raw === null
      ? { favorites: [], custom: [] }
      : savedSchema.parse(JSON.parse(raw));
  localStorage.setItem(
    key,
    JSON.stringify({ ...saved, custom: [brief, ...saved.custom] }),
  );
  window.dispatchEvent(new Event(changed));
  return brief;
}
export function load(): Saved {
  try {
    return savedSchema.parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return { favorites: [], custom: [] };
  }
}
function lengthLabel(s: number) {
  return s % 60 ? `${s}s` : `${s / 60} min`;
}
const durations = ["Under 1 min", "1–2 min", "Over 2 to under 5 min", "5+ min"];
const choices = {
  category: categories,
  ratio: ratios.options,
  cast: casts,
  level: levels,
};
const labels = {
  category: "Category",
  ratio: "Format",
  cast: "Cast",
  level: "Complexity",
} as const;
const filters = {
  ...choices,
  duration: durations,
  status: ["Demonstrated", "Experimental", "Concept", "Custom"],
};
const filterLabels = { ...labels, duration: "Duration", status: "Readiness" };
const fields = Object.keys(choices) as (keyof typeof choices)[];
const filterKeys = Object.keys(filters) as (keyof typeof filters)[];
function LibraryDialog({
  projects,
  initial,
  close,
  apply,
}: {
  projects: Project[];
  initial?: Brief;
  close: () => void;
  apply: (idea: string, audio: Brief["audio"]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, edit] = useState(initial);
  const [saved, setSaved] = useState(load);
  useLayoutEffect(() => {
    const refresh = () => setSaved(load());
    window.addEventListener(changed, refresh);
    return () => window.removeEventListener(changed, refresh);
  }, []);
  const [error, warn] = useState("");
  const [query, search] = useState("");
  const [favorites, onlyFavorites] = useState(false);
  const [selected, select] = useState<
    Partial<Record<keyof typeof filters, string>>
  >({});
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLElement>("[data-first]")?.focus();
  }, [draft?.id]);
  function store(next: Saved) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      warn("");
      return true;
    } catch {
      warn("Could not save locally. Check available storage.");
      return false;
    }
  }
  function star(b: Brief) {
    const on = saved.favorites.includes(b.id);
    return (
      <button
        aria-label={`Favorite ${b.name}`}
        aria-pressed={on}
        onClick={() =>
          store({
            ...saved,
            favorites: on
              ? saved.favorites.filter((id) => id !== b.id)
              : [...saved.favorites, b.id],
          })
        }
      >
        <Star fill={on ? "currentColor" : "none"} />
      </button>
    );
  }
  const visible = [...saved.custom, ...templates].filter((b) => {
    const duration =
      durations[
        b.seconds < 60 ? 0 : b.seconds <= 120 ? 1 : b.seconds < 300 ? 2 : 3
      ];
    const data = { ...b, duration, status: status(b) };
    return (
      (!favorites || saved.favorites.includes(b.id)) &&
      filterKeys.every((k) => !selected[k] || selected[k] === data[k]) &&
      [
        b.name,
        b.category,
        b.story,
        b.direction,
        b.style,
        media.get(b.id)?.title,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });
  const clip = draft && media.get(draft.id);
  const valid = briefSchema.safeParse(draft);
  const sources = projects.flatMap((p, i) =>
    p.timelines.map((t, j) => ({
      p,
      j,
      id: `${i}/${j}`,
      title: `${p.name} / ${t.name}`,
    })),
  );
  function save(copy: boolean) {
    if (!valid.success) return;
    const b = { ...valid.data, id: copy ? crypto.randomUUID() : valid.data.id };
    if (
      store({
        ...saved,
        custom: [b, ...saved.custom.filter((c) => c.id !== b.id)],
      })
    )
      edit(b);
  }
  const mine = draft && saved.custom.some((c) => c.id === draft.id);
  return (
    <dialog
      ref={ref}
      className="prompt-dialog"
      aria-labelledby="prompt-title"
      onCancel={close}
    >
      <div className="prompt-bar">
        {draft && (
          <button onClick={() => edit(undefined)}>
            <ArrowLeft />
            All templates
          </button>
        )}
        <h2 id="prompt-title">
          {draft ? "Edit creative brief" : "Prompt templates"}
        </h2>
        <div className="grow" />
        {draft?.id && star(draft)}
        <button aria-label="Close templates" onClick={close}>
          <X />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!draft ? (
        <>
          <div className="prompt-bar">
            <input
              type="search"
              data-first
              className="grow"
              placeholder="Search templates, subjects or styles"
              aria-label="Search templates"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button
              aria-pressed={favorites}
              onClick={() => onlyFavorites(!favorites)}
            >
              <Star />
              Favorites
            </button>
            {sources.length > 0 && (
              <select
                aria-label="Copy brief from project"
                value=""
                onChange={(e) => {
                  const source = sources.find((s) => s.id === e.target.value);
                  if (source) edit(fromProject(source.p, source.j));
                }}
              >
                <option value="">From project…</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={() =>
                edit({
                  ...templates[0],
                  id: "",
                  name: "",
                  category: "Storytelling",
                  seconds: 60,
                  cast: "Small cast",
                  level: "Medium",
                  story: "",
                  direction: "",
                  check: "",
                  style: "",
                })
              }
            >
              <Plus />
              New template
            </button>
          </div>
          <div className="prompt-bar">
            {filterKeys.map((k) => (
              <select
                key={k}
                aria-label={filterLabels[k]}
                value={selected[k] ?? ""}
                onChange={(e) => select({ ...selected, [k]: e.target.value })}
              >
                <option value="">{filterLabels[k]}</option>
                {filters[k].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ))}
            <button
              onClick={() => {
                select({});
                search("");
                onlyFavorites(false);
              }}
            >
              Reset
            </button>
            <span role="status">{visible.length} results</span>
          </div>
          <div className="prompt-results">
            {!visible.length && (
              <p>No templates match. Reset filters or try another search.</p>
            )}
            {visible.map((b) => (
              <div className="prompt-entry" key={b.id}>
                <button onClick={() => edit(b)}>
                  <Artwork brief={b} />
                  <strong>{b.name}</strong>
                  <span>
                    {b.category} · {lengthLabel(b.seconds)} · {b.ratio}
                  </span>
                  <span>
                    {status(b)}
                    {media.has(b.id) ? " · View clip" : ""}
                  </span>
                </button>
                {star(b)}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="prompt-edit">
            <div>
              {clip ? (
                <video
                  key={clip.clip}
                  src={clip.clip}
                  poster={clip.image}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  aria-label={clip.title}
                />
              ) : (
                <div className="prompt-cover">
                  <Artwork brief={draft} />
                </div>
              )}
              <p>
                {clip
                  ? `${clip.title} · 9s rendered example · Original settings`
                  : mine
                    ? "Custom template · Saved on this device"
                    : draft.id
                      ? `${status(draft)} · Illustrated example`
                      : "New template · Not saved"}
              </p>
              <p>
                {!draft.id
                  ? "Only text and settings are copied. Review the brief before saving."
                  : "Edit the brief, then review the prompt on your dashboard before sending it to Video Agent."}
              </p>
              <div className="prompt-pairs">
                {fields.map((k) => (
                  <label key={k}>
                    {labels[k]}
                    <select
                      value={draft[k]}
                      onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                    >
                      {choices[k].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label>
                Duration (1–600 seconds)
                <input
                  type="number"
                  min="1"
                  max="600"
                  value={draft.seconds || ""}
                  onChange={(e) =>
                    edit({ ...draft, seconds: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Language
                <input
                  value={draft.language}
                  onChange={(e) => edit({ ...draft, language: e.target.value })}
                />
              </label>
              <DraftSound
                value={draft.audio}
                change={(audio) => edit({ ...draft, audio })}
              />
              <label>
                Visual style
                <input
                  value={draft.style}
                  onChange={(e) => edit({ ...draft, style: e.target.value })}
                />
              </label>
            </div>
            <div>
              <label>
                Template name
                <input
                  required
                  data-first
                  value={draft.name}
                  onChange={(e) => edit({ ...draft, name: e.target.value })}
                />
              </label>
              {(["story", "direction", "check"] as const).map((k) => (
                <label key={k}>
                  {
                    {
                      story: "Story, characters & locations",
                      direction: "Camera, lighting & sound",
                      check: "Continuity & quality checks",
                    }[k]
                  }
                  <textarea
                    required={k === "story"}
                    rows={k === "story" ? 7 : 4}
                    value={draft[k]}
                    onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </div>
          <div className="prompt-bar">
            {mine && (
              <button
                onClick={() => {
                  if (
                    store({
                      custom: saved.custom.filter((c) => c.id !== draft.id),
                      favorites: saved.favorites.filter(
                        (id) => id !== draft.id,
                      ),
                    })
                  )
                    edit({ ...draft, id: "" });
                }}
              >
                Remove saved template
              </button>
            )}
            <div className="grow" />
            {mine && (
              <button disabled={!valid.success} onClick={() => save(false)}>
                Save changes
              </button>
            )}
            <button disabled={!valid.success} onClick={() => save(true)}>
              {draft.id ? "Save as copy" : "Save template"}
            </button>
            <button
              className="accent"
              disabled={!valid.success}
              onClick={() => {
                if (valid.success)
                  apply(promptFor(valid.data), valid.data.audio);
              }}
            >
              Use prompt
              <ArrowUpRight />
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
export function PromptLibrary({
  projects,
  apply,
}: {
  projects: Project[];
  apply: (text: string, audio: Brief["audio"]) => void;
}) {
  const [open, show] = useState<{ initial?: Brief }>();
  return (
    <>
      <div className="prompt-bar prompt-heading">
        <h2>Try a prompt</h2>
        <div className="grow" />
        <button onClick={() => show({})}>
          Browse all templates
          <ArrowUpRight />
        </button>
      </div>
      <div className="starts">
        {featured.map((id) => {
          const b = templates.find((t) => t.id === id)!;
          return (
            <button key={id} onClick={() => show({ initial: b })}>
              <Artwork brief={b} />
              <span>
                {lengthLabel(b.seconds)} · {b.ratio} · {status(b)}
              </span>
              <strong>
                {b.name}
                <ArrowUpRight />
              </strong>
            </button>
          );
        })}
      </div>
      {open && (
        <LibraryDialog
          projects={projects}
          initial={open.initial}
          close={() => show(undefined)}
          apply={(text, audio) => {
            show(undefined);
            apply(text, audio);
          }}
        />
      )}
    </>
  );
}
