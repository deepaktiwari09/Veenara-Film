import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ResponseStream, runAgent } from "./agent";
import {
  commitBuild,
  latestLibrary,
  refreshKey,
  defaultsForSettings,
  preferences,
} from "./storage";
import {
  acceptStage,
  approveBuild,
  buildProgress,
  characterScene,
  finishBuild,
  session,
  stageRequest,
} from "./projectBuild";
import {
  id,
  sizes,
  type Library,
  type Project,
  type Scene,
  type Timeline,
} from "./model";
import type { Build } from "./buildState";
import { draw } from "./render";
import { serialAudio } from "./audioClient";
import { recordTask } from "./draftAudio";
import { source } from "./media";

type Prefs = typeof defaultsForSettings;
type Run = { job: string; stopped: boolean; audio?: Promise<void> };
export function notifyLibrary() {
  window.dispatchEvent(new StorageEvent("storage", { key: refreshKey }));
}
export function useBuildQueue(
  enabled: boolean,
  lib: Library,
  prefs: Prefs,
  report: (s: string) => void,
) {
  const active = useRef(new Map<string, Run>());
  const claimed = useRef(new Map<string, number>());
  const [tick, wake] = useState(0);
  const keep = +prefs.retention;
  async function change(index: number, p: Project, next: Project) {
    const saved = await commitBuild(index, p, next, keep);
    notifyLibrary();
    return saved?.projects[index];
  }
  async function work(index: number, source: Project, run: Run) {
    let p = source;
    try {
      while (!run.stopped && p.build?.status === "queued") {
        claimed.current.set(p.build.id, p.build.version);
        const running = await change(index, p, {
          ...p,
          build: {
            ...p.build,
            status: "running",
            session,
            started: Date.now(),
          },
        });
        if (!running || run.stopped) return;
        p = running;
        if (p.build!.stage === "audio") {
          run.job = "";
          await serialAudio(() => {
            if (run.stopped) return Promise.resolve();
            run.audio = (async () => {
              const save = async (next: Project) => {
                const saved = await change(index, p, next);
                if (!saved) {
                  run.stopped = true;
                  throw Error("Draft changed");
                }
                p = saved;
              };
              const next = await recordTask(p, save, () => run.stopped);
              if (!run.stopped) await save(next);
            })();
            return run.audio;
          });
          continue;
        }
        const prompt = stageRequest(p, lib.creator);
        let fix = "";
        for (let attempt = 0; attempt < 2; attempt++) {
          run.job = id();
          const raw = await runAgent(prefs, prompt + fix, run.job, () => {});
          if (run.stopped) return;
          let next: Project;
          try {
            next = acceptStage(
              p,
              new ResponseStream(prefs.adapter).json(raw),
              Date.now() - p.build!.started,
            );
          } catch (e) {
            if (attempt) throw e;
            fix = `\nCorrect this stage. ${String(e).slice(0, 700)}. Return the complete corrected JSON for this stage only.`;
            continue;
          }
          const saved = await change(index, p, next);
          if (!saved) return;
          p = saved;
          break;
        }
      }
    } catch (e) {
      if (!run.stopped && p.build)
        await change(index, p, {
          ...p,
          build: {
            ...p.build,
            status: "failed",
            error: String(e).slice(0, 450),
          },
        });
    }
  }
  useEffect(() => {
    if (!enabled) return;
    for (const [index, p] of lib.projects.entries()) {
      const b = p.build;
      if (!b || active.current.has(b.id)) continue;
      if (b.session !== session && ["running", "queued"].includes(b.status)) {
        void change(index, p, {
          ...p,
          build: { ...b, status: "paused" },
        }).catch((e) => report(String(e)));
        continue;
      }
      if (
        b.status !== "queued" ||
        active.current.size >= 3 ||
        prefs.mode === "Manual" ||
        (claimed.current.get(b.id) ?? -1) >= b.version
      )
        continue;
      const run = { job: "", stopped: false };
      active.current.set(b.id, run);
      void work(index, p, run)
        .catch((e) => report(String(e)))
        .finally(() => {
          active.current.delete(b.id);
          wake((n) => n + 1);
        });
    }
  }, [enabled, lib, tick, prefs]);
  return async (
    index: number,
    p: Project,
    action: "pause" | "resume" | "keep",
  ) => {
    const b = p.build!;
    const run = active.current.get(b.id);
    try {
      if (run && action === "pause") {
        run.stopped = true;
        // Let a submission in flight save its ticket before incrementing the
        // version for pause. Never cancel another application's recording.
        if (run.audio) await run.audio.catch(() => {});
        if (run.job)
          void invoke("cancel_agent", { job: run.job }).catch((e) =>
            report(String(e)),
          );
      }
      const latest = (await latestLibrary()).library?.projects[index];
      if (!latest?.build || latest.build.id !== b.id) return;
      if (action !== "pause" && latest.build.version !== b.version) return;
      if (action === "pause" && latest.build.status === "waiting") return;
      const next =
        action === "keep"
          ? finishBuild(latest)
          : {
              ...latest,
              build: {
                ...latest.build,
                session,
                error: undefined,
                status:
                  action === "pause"
                    ? ("paused" as const)
                    : ("queued" as const),
              },
            };
      if (!(await change(index, latest, next)) && action === "pause") {
        const current = (await latestLibrary()).library?.projects[index];
        if (
          current?.build?.id === b.id &&
          ["running", "queued"].includes(current.build.status)
        )
          await change(index, current, {
            ...current,
            build: { ...current.build, status: "paused" },
          });
      }
    } catch (e) {
      report(String(e));
    }
  };
}
function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function Countdown({ b }: { b: Build }) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = now - b.started,
    remaining = (b.outline?.shots.length ?? 0) - b.shotTimes.length;
  const estimate =
    (b.shotTimes.reduce((n, v) => n + v, 0) / b.shotTimes.length) * remaining -
    elapsed;
  return (
    <time>
      {b.stage === "shots" && estimate > 0
        ? `~${clock(estimate)} left`
        : `${clock(elapsed)} elapsed`}
    </time>
  );
}
function Progress({ b }: { b: Build }) {
  const { step, max, label } = buildProgress(b);
  return (
    <>
      <div role="status">
        {b.status === "failed"
          ? "Failed · "
          : b.status === "queued"
            ? "Queued · "
            : b.status === "paused"
              ? "Paused · "
              : ""}
        {label}
      </div>
      <progress aria-label={label} value={step} max={max} />
      <div className="build-meta">
        <span>
          {b.status === "waiting"
            ? "Your approval needed"
            : b.outline
              ? `${max - step} step${max - step === 1 ? "" : "s"} left`
              : "Project saved"}
        </span>
        {b.status === "running" && <Countdown b={b} />}
      </div>
    </>
  );
}
export function BuildCard({
  p,
  index,
  open,
  action,
  manual,
}: {
  p: Project;
  index: number;
  open: () => void;
  action: ReturnType<typeof useBuildQueue>;
  manual: boolean;
}) {
  const b = p.build!,
    running = ["running", "queued"].includes(b.status);
  return (
    <article className="build-card" title={b.error}>
      <button onClick={open} className="build-open">
        <strong>{p.name}</strong>
        <Progress b={b} />
      </button>
      <div className="build-meta">
        <button onClick={open}>
          {b.status === "waiting" ? "Review" : "Open live"}
        </button>
        {running ? (
          <button onClick={() => action(index, p, "pause")}>Pause</button>
        ) : (
          <>
            <button onClick={() => action(index, p, "keep")}>Keep draft</button>
            {b.status !== "waiting" && (
              <button
                disabled={manual}
                onClick={() => action(index, p, "resume")}
              >
                {b.status === "failed" ? "Retry" : "Resume"}
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}
function DraftPlayer({ mediaKey, name }: { mediaKey: string; name: string }) {
  const [url, set] = useState("");
  useEffect(() => {
    let closed = false,
      src = "";
    source(mediaKey)
      .then((file) => {
        if (!closed) {
          src = URL.createObjectURL(file);
          set(src);
        }
      })
      .catch(() => {
        if (!closed) set("");
      });
    return () => {
      closed = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [mediaKey]);
  return url ? (
    <audio
      aria-label={name}
      style={{ width: "100%" }}
      controls
      preload="none"
      src={url}
    />
  ) : null;
}
function Still({
  scene,
  ratio = "16:9",
}: {
  scene: Scene;
  ratio?: Timeline["ratio"];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [w, h] = sizes[ratio];
  useEffect(() => {
    if (ref.current) draw(ref.current, scene, Math.floor(scene.frames / 2));
  }, [scene, ratio]);
  return (
    <canvas
      ref={ref}
      width={480}
      height={Math.round((480 * h) / w)}
      aria-label={scene.title}
    />
  );
}
export function LiveBuild({
  initial,
  index,
}: {
  initial: Project;
  index: number;
}) {
  const [p, show] = useState(initial),
    [error, warn] = useState("");
  const b = p.build!,
    t = p.timelines[0];
  useEffect(() => {
    let seq = 0;
    async function refresh() {
      const n = ++seq;
      try {
        const next = (await latestLibrary()).library?.projects[index];
        if (n !== seq || !next) return;
        if (!next.build) {
          location.reload();
          return;
        }
        show((old) =>
          old.build?.version === next.build?.version ? old : next,
        );
      } catch (e) {
        warn(String(e));
      }
    }
    function sync(e: StorageEvent) {
      if (e.key === refreshKey) void refresh();
    }
    window.addEventListener("storage", sync);
    window.addEventListener("focus", refresh);
    void refresh();
    return () => {
      seq++;
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", refresh);
    };
  }, [index]);
  async function approve() {
    try {
      const next = approveBuild(p);
      const result = await commitBuild(
        index,
        p,
        next,
        +preferences(localStorage.studioSettings).retention,
      );
      if (!result || !next.build) location.reload();
      else show(result.projects[index]);
    } catch (e) {
      warn(String(e));
    }
  }
  return (
    <div className="live-build">
      <header>
        <h2>{p.name}</h2>
        <button
          onClick={() =>
            invoke("open_window", {
              project: null,
              name: "",
              timeline: 0,
              frame: 0,
            })
          }
        >
          Dashboard
        </button>
        {b.status === "waiting" && (
          <button className="accent" onClick={approve}>
            {b.stage === "approval"
              ? "Approve characters"
              : b.recording?.tasks.length
                ? "Accept storyboard & record audio"
                : "Accept storyboard"}
          </button>
        )}
      </header>
      <section>
        <Progress b={b} />
      </section>
      {(error || b.error) && <p role="alert">{error || b.error}</p>}
      {b.audio && b.audio !== "Off" && (
        <p>
          Audio Agent Studio · {b.audio} · {b.recording?.cursor ?? 0} of{" "}
          {b.recording?.tasks.length ?? 0} audio tasks complete. Keep Audio
          Agent Studio open.
        </p>
      )}
      <p>
        Live draft · Manage background work on the dashboard. Editing opens when
        you finish or keep the draft.
      </p>
      <h3>Brief</h3>
      <p>{p.bible}</p>
      {b.cast?.length && (
        <>
          <h3>
            {b.stage === "approval" ? "Proposed characters" : "Characters"}
          </h3>
          <div className="build-gallery">
            {b.cast.map((look) => (
              <figure key={look.actor}>
                <Still scene={characterScene(look)} />
                <figcaption>{look.actor}</figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
      {p.assets.some((a) => a.kind === "Environment") && (
        <>
          <h3>Locations</h3>
          <div className="build-gallery">
            {p.assets
              .filter((a) => a.kind === "Environment")
              .map((a) => (
                <figure key={a.id}>
                  <Still scene={a.scene} ratio={t.ratio} />
                  <figcaption>{a.name}</figcaption>
                </figure>
              ))}
          </div>
        </>
      )}
      {b.outline && (
        <>
          <h3>
            Storyboard · {t.clips.length}/{b.outline.shots.length} staged
          </h3>
          <div className="build-gallery">
            {b.outline.shots.map((s, i) => (
              <figure key={i}>
                {t.clips[i] && (
                  <Still scene={t.clips[i].scene} ratio={t.ratio} />
                )}
                <figcaption>
                  <strong>
                    {i + 1}. {s.title} · {t.clips[i]?.end ?? s.frames}f
                  </strong>
                  <p>
                    {s.location} · {s.action}
                  </p>
                  {s.script}
                  {t.clips[i]?.audioBindings?.map((a) => (
                    <div key={a.key}>
                      {a.role} · {a.speaker ?? a.name}
                      <DraftPlayer mediaKey={a.key} name={a.name} />
                    </div>
                  ))}
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
