import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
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

import { PromptLibrary } from "./PromptLibrary";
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
          <PromptLibrary
            projects={projects}
            apply={(text) => {
              clear();
              set(text);
              requestAnimationFrame(() => {
                input.current?.focus();
                input.current?.setSelectionRange(0, 0);
                input.current?.scrollIntoView({ block: "center" });
              });
            }}
          />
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
