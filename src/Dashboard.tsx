import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  FolderOpen,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { draw } from "./render";
import { locate, total, type Project, type Timeline } from "./model";
import { clock } from "./Workspace";
import { destination, resumeKey } from "./setup";
import "./dashboard.css";

const starts = [
  [
    "Short film",
    "Create a 60-second cinematic short film in 16:9 about a scientist who discovers a second moon.",
  ],
  [
    "Vertical short",
    "Create a 30-second vertical short in 9:16 about a race through a city at sunrise. Start with a surprising visual.",
  ],
  [
    "Explainer",
    "Create a 45-second animated explainer in 16:9 about how forests communicate, with a clear visual example.",
  ],
];
function Landscape({ i }: { i: number }) {
  const colors = [
    ["#763333", "#ff895c", "#ffce82"],
    ["#302562", "#8177da", "#ffb9aa"],
    ["#114553", "#2c9f99", "#caf79b"],
  ][i];
  return (
    <svg
      viewBox="0 0 400 130"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sky${i}`} x2=".35" y2="1">
          <stop stopColor={colors[0]} />
          <stop offset=".68" stopColor={colors[1]} />
          <stop offset="1" stopColor={colors[2]} />
        </linearGradient>
      </defs>
      <path fill={`url(#sky${i})`} d="M0 0h400v130H0z" />
      {Array.from({ length: 40 }, (_, j) => (
        <circle
          key={j}
          fill="white"
          opacity=".65"
          cx={(j * 127) % 400}
          cy={(j * j) % 79}
          r={j % 3 === 0 ? 1 : 0.5}
        />
      ))}
      <circle cx="288" cy="62" r="56" fill={colors[2]} opacity=".15" />
      <circle cx="288" cy="62" r="43" fill={colors[2]} />
      {i === 0 && (
        <>
          <ellipse
            cx="288"
            cy="62"
            rx="89"
            ry="12"
            transform="rotate(-18 288 62)"
            stroke="#fff1b9"
            strokeWidth="4"
            fill="none"
          />
          <circle cx="208" cy="38" r="10" fill="#fff3c4" />
          <path
            fill="#963d39"
            d="M0 100L94 40l60 45 50-18 96 50 87-71 36 61v40H0Z"
          />
          <path fill="#371f2e" d="M0 70l86 5 123 43 91-13 100-30v56H0Z" />
        </>
      )}
      {i === 1 &&
        Array.from({ length: 2 }, (_, layer) => (
          <g key={layer} fill={layer ? "#201937" : "#594589"}>
            {Array.from({ length: 23 }, (_, j) => {
              const x = j * 19 - 5,
                y = layer ? 88 - ((j * 37) % 30) : 76 - ((j * 17) % 51);
              return (
                <g key={j}>
                  <rect x={x} y={y} width={18} height="118" />
                  <rect x={x + 4} y={y - 6} width="6" height="8" />
                  {[0, 1, 2, 3].map((k) => (
                    <rect
                      key={k}
                      x={x + 4 + 5 * (k % 2)}
                      y={y + 6 + k * 7}
                      width="4"
                      height="3"
                      fill="#ffdd98"
                    />
                  ))}
                </g>
              );
            })}
          </g>
        ))}
      {i === 2 && (
        <>
          <path
            fill="#308680"
            d="M0 62L117 9l109 77 42-28 54 38 76-63 12 100H0Z"
          />
          {Array.from({ length: 28 }, (_, j) => {
            const h = 40 + ((j * 41) % 73);
            return (
              <path
                key={j}
                fill={j % 2 ? "#165454" : "#092f37"}
                transform={`translate(${j * 16} ${142 - h}) scale(1 ${h / 90})`}
                d="M0 0l15 37h-6l12 24h-8l14 29h-54l14-29h-8l12-24h-6Z"
              />
            );
          })}
        </>
      )}
    </svg>
  );
}
const Cover = memo(function Cover({
  t,
  frame,
}: {
  t: Timeline;
  frame: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { c } = locate(t.clips, frame);
  useLayoutEffect(() => {
    if (ref.current)
      draw(
        ref.current,
        { ...c.scene, caption: false, fade: false },
        Math.floor((c.start + c.end) / 2),
      );
  }, [c]);
  return c.media ? (
    <img src={c.media.thumb} alt="" />
  ) : (
    <canvas ref={ref} width={640} height={360} aria-hidden />
  );
});
const spells = [
  "Cooking up a story…",
  "A little camera magic…",
  "Finding the right angle…",
  "Mixing light and shadow…",
  "Adding a pinch of drama…",
  "Giving the details some love…",
];
export function GenerationStatus({
  progress,
  cancel,
  mode,
  editor = false,
}: {
  editor?: boolean;
  progress: string;
  cancel: () => void;
  mode: string;
}) {
  const [start] = useState(() => performance.now());
  const [elapsed, tick] = useState(0);
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const timer = setInterval(
      () => tick(Math.floor((performance.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [start]);
  const stopping = progress.startsWith("Cancelling");
  const waiting =
    progress.startsWith("Waiting for assistant text") ||
    progress.startsWith("Starting ");
  return (
    <div className="idea-progress" data-still={paused || stopping}>
      <button
        className="magic"
        disabled={stopping}
        onClick={() => pause(!paused)}
        title={paused ? "Play animation" : "Pause animation"}
        aria-label={paused ? "Play animation" : "Pause animation"}
      >
        <Sparkles aria-hidden />
        <span aria-hidden>✦</span>
        <span aria-hidden>✧</span>
      </button>
      <div className="grow">
        {!stopping && !paused && (
          <div className="spell" aria-hidden key={Math.floor(elapsed / 5)}>
            {spells[Math.floor(elapsed / 5) % spells.length]}
          </div>
        )}
        <div className="row">
          <strong role="status">
            {stopping
              ? "Cancelling request…"
              : editor
                ? waiting
                  ? "Waiting for Video Agent"
                  : "Receiving reply…"
                : progress === "Revising storyboard…"
                  ? progress
                  : waiting
                    ? "Waiting for the storyboard"
                    : "Receiving storyboard…"}
          </strong>
          <time>
            {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
          </time>
        </div>
        <progress
          aria-label={editor ? "Video Agent working" : "Generating storyboard"}
        />
        {!editor && (
          <p>
            {elapsed >= 60 && waiting
              ? "Still waiting for the model. Some providers send all shots together. "
              : ""}
            {mode === "Autonomous"
              ? "Studio will check the shots and open your project in a new window."
              : "You’ll review the shots before creating the project."}
          </p>
        )}
      </div>
      <button onClick={cancel} disabled={stopping}>
        Cancel
      </button>
    </div>
  );
}
type Props = {
  projects: Project[];
  resume: boolean;
  legacy: number[];
  busy: string;
  progress: string;
  cancel: () => void;
  created: number | null;
  dismiss: () => void;
  mode: string;
  adapter: string;
  proposal: Project | null;
  clear: () => void;
  create: (p: Project) => void;
  open: (i: number, ti: number, f: number) => void;
  modal: (name: string) => void;
  generate: (idea: string) => void;
};
export function Dashboard({
  projects,
  resume,
  legacy,
  busy,
  progress,
  cancel,
  created,
  dismiss,
  mode,
  adapter,
  proposal,
  clear,
  create,
  open,
  modal,
  generate,
}: Props) {
  const [idea, set] = useState(""),
    [query, filter] = useState(""),
    [sort, order] = useState("Recent");
  const input = useRef<HTMLTextAreaElement>(null);
  const ready = created === null ? undefined : projects[created];
  const rows = projects
    .map((p, i) => ({
      p,
      i,
      ...destination(
        p,
        resume ? localStorage.getItem(resumeKey(p, i)) : null,
        resume && legacy[0] === i ? legacy[1] : 0,
      ),
    }))
    .filter(({ p }) =>
      p.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.p.name.localeCompare(b.p.name)
        : b.opened - a.opened || b.i - a.i,
    );
  const name = localStorage.getItem("studio.creatorName")?.trim();
  return (
    <div className="dashboard">
      <header>
        <img
          src={new URL("../icon.svg", import.meta.url).href}
          width="32"
          alt=""
        />
        <strong>Video Agent Studio</strong>
        <div className="grow" />
        <button disabled={!!busy} onClick={() => modal("Open copy")}>
          <FolderOpen />
          Open .vagent / .vascene
        </button>
        <button
          disabled={!!busy}
          title="Agent settings"
          onClick={() => modal("Settings")}
        >
          <Settings />
          Settings
        </button>
      </header>
      <main>
        <h1>{name ? `Hi ${name}! ` : ""}What should we create?</h1>
        <form
          className="idea"
          aria-label="Set up a project with Video Agent"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && idea.trim()) generate(idea.trim());
          }}
        >
          <Sparkles />
          <textarea
            ref={input}
            aria-label="Describe your project idea"
            rows={2}
            placeholder="Describe a story, short film or explainer…"
            required
            value={idea}
            disabled={!!busy}
            onChange={(e) => {
              set(e.target.value);
              clear();
            }}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            title="Create with Video Agent"
            aria-label="Create with Video Agent"
            disabled={!!busy || !idea.trim() || mode === "Manual"}
          >
            <ArrowRight />
          </button>
        </form>
        <button
          className="agent-info"
          disabled={!!busy}
          onClick={() => modal("Settings")}
        >
          {mode === "Manual"
            ? "Manual mode · Enable Assisted or Autonomous in Settings"
            : `Video Agent · ${adapter} · ${mode}`}
        </button>
        {busy && progress && (
          <GenerationStatus progress={progress} cancel={cancel} mode={mode} />
        )}
        {!busy && ready && created !== null && (
          <div className="idea-review row">
            <div className="grow" role="status">
              <strong>{ready.name}</strong>
              <p>
                Project saved · {ready.timelines[0].clips.length} shots ·{" "}
                {clock(total(ready.timelines[0].clips))}
              </p>
            </div>
            <button className="accent" onClick={() => open(created, 0, 0)}>
              Open project
            </button>
            <button aria-label="Dismiss project confirmation" onClick={dismiss}>
              <X />
            </button>
          </div>
        )}
        {proposal && (
          <div className="idea-review">
            <small role="status">
              Storyboard ready · Review before creating your project
            </small>
            <h2>{proposal.name}</h2>
            <p>{proposal.bible}</p>
            <small>
              {proposal.timelines[0].ratio} ·{" "}
              {clock(total(proposal.timelines[0].clips))} ·{" "}
              {proposal.assets.length} assets
            </small>
            <details>
              <summary>
                Review {proposal.timelines[0].clips.length} shots
              </summary>
              {proposal.timelines[0].clips.map((c) => (
                <div key={c.id} className="shot-review">
                  <Cover
                    t={{ ...proposal.timelines[0], clips: [c] }}
                    frame={0}
                  />
                  <p>
                    <strong>
                      {c.scene.title} · {c.end}f ·{" "}
                      {c.scene.cameraMove && c.scene.cameraMove !== "Off"
                        ? c.scene.cameraMove
                        : c.scene.camera}
                    </strong>
                    <br />
                    {c.scene.script}
                  </p>
                </div>
              ))}
            </details>
            <button
              disabled={!!busy}
              className="accent"
              onClick={() => create(proposal)}
            >
              Create project
            </button>
            <button onClick={clear}>
              <X />
              Discard
            </button>
          </div>
        )}
        {!busy && !proposal && (
          <div className="starts">
            {starts.map(([label, example], i) => (
              <button
                key={label}
                disabled={!!busy}
                title={example}
                onClick={() => {
                  clear();
                  set(example);
                  input.current?.focus();
                  input.current?.select();
                }}
              >
                <Landscape i={i} />
                <span>Try a prompt</span>
                <strong>
                  {label} <ArrowUpRight />
                </strong>
              </button>
            ))}
          </div>
        )}
        <div className="project-tools">
          <h2>
            <LayoutGrid />
            Projects <small>{rows.length}</small>
          </h2>
          <div className="grow" />
          <label>
            <Search />
            <input
              aria-label="Search projects"
              placeholder="Search projects"
              type="search"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
          <select
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            <option>Recent</option>
            <option>Name</option>
          </select>
        </div>
        <div className="project-grid">
          <button
            className="new-card"
            disabled={!!busy}
            onClick={() => modal("New project")}
          >
            <Plus /> New project
          </button>
          {rows.map(({ p, i, timeline, frame }) => {
            const t = p.timelines[timeline];
            return (
              <button
                key={i}
                className="project-card"
                disabled={!!busy}
                title={`Open ${p.name} · ${t.name} · ${clock(frame)}`}
                onClick={() => open(i, timeline, frame)}
              >
                {t.clips.length ? (
                  <Cover t={t} frame={frame} />
                ) : (
                  <div className="empty-cover">Empty timeline</div>
                )}
                <span>{t.ratio}</span>
                <strong>{p.name}</strong>
                <small>
                  {t.name} · {t.clips.length}{" "}
                  {t.clips.length === 1 ? "shot" : "shots"} ·{" "}
                  {clock(total(t.clips))}
                </small>
              </button>
            );
          })}
          {!rows.length && projects.length > 0 && (
            <p>No projects match your search.</p>
          )}
        </div>
      </main>
    </div>
  );
}
