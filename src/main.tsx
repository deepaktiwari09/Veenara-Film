import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { z } from "zod";
import {
  Settings,
  Plus,
  Undo2,
  Redo2,
  Download,
  Play,
  Pause,
  Scissors,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Clapperboard,
  PanelsTopLeft,
  Boxes,
  BookOpen,
  SlidersHorizontal,
  History,
  ShieldCheck,
  ArrowUp,
  Lock,
  Unlock,
  X,
  FolderOpen,
  SkipBack,
  Volume2,
  VolumeX,
  Brain,
  Search,
  PanelLeft,
  PanelRight,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronsDown,
  ChevronsUp,
} from "lucide-react";
import {
  Library,
  Scene,
  Timeline,
  Group,
  placeAsset,
  blankProject,
  clip,
  defaults,
  locate,
  total,
  length,
  split,
  copyClip,
  setClipAudio,
  revise,
  proposal,
  schema,
  groups,
  sizes,
  check,
  id,
} from "./model";
import { draw, render, sound } from "./render";
import { cache as smartCache } from "./smartCache";
import { useProxy } from "./useProxy";
import { SettingsPage } from "./SettingsPage";
import { LongForm } from "./LongForm";
import { DeliveryStudio } from "./DeliveryStudio";
import { Portability } from "./Portability";
import { Recovery, enqueue } from "./Recovery";
import { Production } from "./ProductionStudio";
import { PairControls } from "./PairControls";
import { BlenderStudio } from "./BlenderStudio";
import { ComfyStudio } from "./ComfyStudio";
import { HyperStudio } from "./HyperStudio";
import { PluginStudio } from "./PluginStudio";
import { windowed } from "./large";
import type { ProxyMode } from "./proxies";
import {
  instructions,
  preview,
  ResponseStream,
  runAgent,
  checkVisualPass,
} from "./agent";
import "./style.css";
import {
  clock,
  Commands,
  Stage,
  TimelineView,
  useWorkspace,
  type Command,
} from "./Workspace";
import { spaces, parsePosition, type Space, type Layout } from "./layout";
import { AssetManager } from "./AssetManager";
import { compile, importScene } from "./runtimeBridge";
import { decode, importMovie, mix, source, storeTrack } from "./media";
import { Live } from "./Live";
import { renderer, type Backend, type Renderer } from "./skia";
import { Dashboard, GenerationStatus } from "./Dashboard";
import { ItemPanel } from "./ItemPanel";
import { ItemAudio } from "./AudioAgent";
import { audioCall, audioFile, discoverAudio } from "./audioClient";
import { NextClip } from "./NextClip";
import { resumeKey } from "./setup";
import { LiveBuild, useBuildQueue, notifyLibrary } from "./BuildQueue";
import { beginBuild } from "./projectBuild";
import type { Project } from "./model";
import { publish, version } from "./assets";
import { useLiveBridge, uiCommand } from "./liveBridge";
import { describe, projectTool, mutateProject, reads } from "./liveEdit";
import { history as revisions } from "./storage";
import { librarySchema } from "./pack";
import { templates, briefSchema, promptFor } from "./briefs";
import { createTemplate, load as savedTemplates } from "./PromptLibrary";
import { CharacterStudio } from "./CharacterStudio";
import { castDirection, checkCast } from "./character";
import { CastSheet, Performance } from "./CastSheet";
import { Wardrobe } from "./Wardrobe";
import {
  anatomy,
  cues,
  rig,
  expression,
  motion,
  behavior,
} from "./engine/scene";
import { ActingStudio, direct } from "./ActingStudio";
import { WorldBuilder } from "./WorldBuilder";
import { IdeaStudio } from "./IdeaStudio";
import { ScriptStudio } from "./ScriptStudio";
import { commitDraft } from "./writing";
import { StoryStudio } from "./StoryStudio";
import { BoardStudio } from "./BoardStudio";
import { AnimaticStudio } from "./AnimaticStudio";
import { ClipGenerator } from "./ClipGenerator";
import { Variations } from "./Variations";
import { FeedbackStudio } from "./FeedbackStudio";
import { ComponentLocks } from "./ComponentLocks";
import { BatchStudio } from "./BatchStudio";
import { VoiceStudio } from "./VoiceStudio";
import { SpeechStudio } from "./SpeechStudio";
import { SoundDirector } from "./SoundDirector";
import { MusicStudio } from "./MusicStudio";
import { MasterStudio } from "./MasterStudio";
import { AudioTimeline } from "./AudioTimeline";
import { TimelinePro } from "./TimelinePro";
import { AIEditor } from "./AIEditor";
import { QualityInspector } from "./QualityInspector";
import { RenderQueue, type Job as RenderJob } from "./renderQueue";
import {
  passes,
  critique,
  question as criticQuestion,
  type Pass,
} from "./critic";
import { GraphicsLayer, GraphicsStudio } from "./GraphicsStudio";
import { CaptionLayer, CaptionStudio } from "./CaptionStudio";
import { GradeFilter, ColorStudio } from "./ColorStudio";
import { KeyframeStudio } from "./KeyframeStudio";
import { SpeedStudio } from "./SpeedStudio";
import { sourceAt } from "./engine/remap";
import { styleAt } from "./engine/curves";
import { PrecisionEditor } from "./PrecisionEditor";
import { SequenceManager, type SequenceAction } from "./SequenceManager";
import {
  duplicate as duplicateSequence,
  compound,
  checkNest,
  nest,
} from "./sequences";
import { layers } from "./engine/runtime";
import { maskAt } from "./engine/compositing";
import { ComedyStudio } from "./ComedyStudio";
import { SyncStudio } from "./SyncStudio";
import { ExtendStudio } from "./ExtendStudio";
import { extend } from "./timing";
import { request as revisionRequest } from "./feedback";
import { useTake as applyTake } from "./takes";
import { PrecisionTiming } from "./PrecisionTiming";
import { resize as resizeShot } from "./timing";
import { SeriesStudio } from "./SeriesStudio";
import { launchEpisode } from "./series";
import { ResearchStudio } from "./ResearchStudio";
import { ReframeStudio } from "./ReframeStudio";
import { composite, exposureBase, type CutContext } from "./transition";
import { Continuity } from "./ContinuityStudio";
import { WorldPicker } from "./WorldPicker";
import { FlightStudio, applyFlight } from "./FlightStudio";
import { carry } from "./continuity";
import { MotionStudio } from "./MotionStudio";
import { studios, customFields } from "./studios";
import { DesignStudio } from "./DesignStudio";
import { ExpressionStudio } from "./ExpressionStudio";
import { RigStudio } from "./RigStudio";
import { Memory } from "./Memory";
import {
  context as creativeContext,
  effective,
  enforce,
  execute,
  taskRequest,
  stepOutputs,
} from "./creative";

const desktop = isTauri();
const tools = {
  Timeline: PanelsTopLeft,
  Storyboard: Clapperboard,
  Catalog: Boxes,
  Script: BookOpen,
  Memory: Brain,
  History,
  Quality: ShieldCheck,
};
const fresh = (): Library => ({
  projects: [],
  global: [],
});
import { get } from "idb-keyval";
import { pack, unpack } from "./pack";
import { engines } from "./engines";
import type { Media } from "./model";
function Movie({
  media,
  frame,
  play,
  ratio,
}: {
  media: Media;
  frame: number;
  play: boolean;
  ratio: Timeline["ratio"];
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [url, set] = useState("");
  useEffect(() => {
    let active = true,
      src = "";
    get<Blob>(media.key).then((blob) => {
      if (active && blob) {
        src = URL.createObjectURL(blob);
        set(src);
      }
    });
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [media.key]);
  useEffect(() => {
    const v = ref.current;
    if (!v || !url) return;
    if (!play || Math.abs(v.currentTime - frame / 30) > 0.12)
      v.currentTime = frame / 30;
    if (play && v.paused) v.play().catch(() => {});
    if (!play) v.pause();
  }, [url, frame, play]);
  return (
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "grid",
        placeItems: "center",
        containerType: "size",
      }}
    >
      <video
        ref={ref}
        muted
        playsInline
        src={url || undefined}
        style={{
          background: "black",
          objectFit: "contain",
          width: `min(100cqw, ${(100 * sizes[ratio][0]) / sizes[ratio][1]}cqh)`,
          aspectRatio: sizes[ratio].join("/"),
        }}
      />
    </div>
  );
}
function Frame({
  cut,
  backend = "Canvas",
  media,
  s,
  f,
  width = 224,
  ratio = "16:9",
}: {
  s: Scene;
  cut?: CutContext;
  backend?: Backend;
  media?: Media;
  f: number;
  width?: number;
  ratio?: Timeline["ratio"];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [w, h] = sizes[ratio];
  const active = useRef<Renderer | null>(null);
  const latest = useRef({ s, f, cut });
  latest.current = { s, f, cut };
  useLayoutEffect(() => {
    const target = ref.current;
    if (!target || backend === "Canvas") return;
    let disposed = false;
    renderer(target, backend).then((device) => {
      if (disposed) {
        device.close();
        return;
      }
      active.current = device;
      target.title = device.name;
      repaint();
    });
    return () => {
      disposed = true;
      active.current?.close();
      active.current = null;
    };
  }, [backend, width, ratio, !!media]);
  function repaint() {
    const target = ref.current;
    if (!target) return;
    const { s, f, cut } = latest.current;
    if (active.current) {
      try {
        active.current.draw(exposureBase(s), f);
        composite(target, s, f, cut);
        return;
      } catch (error) {
        console.warn(error);
        active.current.close();
        active.current = null;
        target.title = "Canvas fallback";
      }
    }
    draw(target, exposureBase(s), f);
    composite(target, s, f, cut);
  }
  useLayoutEffect(() => {
    if (backend === "Canvas" && ref.current) ref.current.title = "Canvas";
    repaint();
  }, [s, f, width, ratio, media, backend, cut?.clips, cut?.index, cut?.output]);
  if (media) return <img src={media.thumb} alt={media.name} />;
  return (
    <canvas
      ref={ref}
      width={width}
      height={Math.round((width * h) / w)}
      aria-label={s.title}
    />
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = React.useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial]")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className={title === "Settings" ? "settings-page" : undefined}
      ref={ref}
      onCancel={close}
      aria-labelledby={heading}
    >
      <header>
        <h1 id={heading}>{title}</h1>
        <button onClick={close} aria-label="Close">
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
import {
  startup,
  slot,
  refreshKey,
  appendProject,
  latestLibrary,
  preferences,
  draftKey,
  Writer,
  defaultsForSettings,
} from "./storage";
import { Versions } from "./Versions";
function Studio({
  initial,
  writer,
  message,
}: {
  initial: Library;
  writer: Writer;
  message: string;
}) {
  const [prefs, config] = useState(() =>
    preferences(localStorage.getItem("studioSettings")),
  );
  const [resume] = useState(() => {
    if (slot !== null) {
      const params = new URLSearchParams(location.search);
      const timeline = Number(params.get("timeline"));
      return [
        slot,
        initial.projects[slot].timelines[timeline] ? timeline : 0,
        Number(params.get("frame")) || 0,
      ];
    }
    const [a, b] =
      prefs.resume === "On"
        ? (localStorage.lastTimeline ?? "").split("/").map(Number)
        : [0, 0];
    return initial.projects[a]?.timelines[b] ? [a, b] : [0, 0];
  });
  const [lib, setLib] = useState(initial),
    [home, showHome] = useState(slot === null),
    [pi, P] = useState(resume[0]),
    [ti, T] = useState(resume[1]),
    [pos, F] = useState(resume[2] ?? 0),
    [play, playing] = useState(false),
    [mute, M] = useState(prefs.muted === "On");
  const workspace = useWorkspace(slot);
  const { layout, visible, panel, update, focus, setFocus } = workspace;
  const { tab } = layout;
  const page = tab === "Storyboard" || tab === "Script" || tab === "Catalog";
  const timelineView = tab === "Timeline";
  const agent = page || layout.agent;
  const [itemMode, inspectItem] = useState(true);
  const [catalogSidebar, attachCatalog] = useState<HTMLDivElement | null>(null);
  const [jobs, showJobs] = useState<RenderJob[]>([]);
  const [queue] = useState(() => new RenderQueue(showJobs));
  const pending = jobs.filter((j) =>
    ["Queued", "Running", "Paused", "Encoding"].includes(j.state),
  ).length;
  const [pass, setPass] = useState<Pass>("Normal"),
    [viewer, audience] = useState(""),
    [comment, writeComment] = useState("");
  const mode = tab === "Quality" ? pass : "Normal";
  const silent = mode === "Normal" ? mute : mode === "Muted picture";
  useEffect(() => {
    setPass("Normal");
    writeComment("");
    audience("");
  }, [pi, ti, tab]);
  const [magnification, magnify] = useState(1);
  function select(tab: keyof typeof tools) {
    inspectItem(true);
    playing(false);
    setFocus(false);
    R(null);
    update({ tab, library: true });
  }
  function navigation() {
    return (
      <nav aria-label="Project views">
        {Object.entries(tools).map(([name, Icon]) => (
          <button
            key={name}
            className={tab === name ? "active" : ""}
            aria-current={tab === name ? "page" : undefined}
            disabled={
              !n &&
              !["Timeline", "Storyboard", "Catalog", "Script"].includes(name)
            }
            onClick={() => select(name as keyof typeof tools)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </nav>
    );
  }
  function A(agent: boolean) {
    setFocus(false);
    update({ agent, inspector: true });
  }
  const [modal, D] = useState(""),
    [status, S] = useState(message),
    [saving, saveState] = useState("Local project");
  const [characterProposal, offerCharacter] = useState<{
    scene: Scene;
    asset?: number;
    base: Library;
  }>();
  const activeAgent = useRef<{ job: string; cancelled: boolean } | null>(null);
  const [output, streamText] = useState("");
  const [created, setCreated] = useState<number | null>(null);
  const [continuation, continueWith] = useState<{
    base: Library;
    target: string;
  } | null>(null);
  const lastWrite = useRef(Promise.resolve(true));
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const promptKey = `${pi}/${ti}/${tab}`;
  const prompt = prompts[promptKey] ?? "";
  function Q(value: React.SetStateAction<string>) {
    setPrompts((old) => ({
      ...old,
      [promptKey]:
        typeof value === "function" ? value(old[promptKey] ?? "") : value,
    }));
  }
  const [busy, B] = useState(""),
    [draft, R] = useState<{
      data: z.infer<typeof proposal>;
      base: Library;
      clip: string;
      note: string;
      summary: string;
      step: boolean;
    } | null>(null);
  function settings(next: typeof prefs) {
    try {
      if (next.adapter !== prefs.adapter) {
        const profiles = JSON.parse(localStorage.agentProfiles || "{}");
        profiles[prefs.adapter] = {
          program: prefs.program,
          model: prefs.model,
        };
        localStorage.agentProfiles = JSON.stringify(profiles);
        const saved = profiles[next.adapter];
        next = {
          ...next,
          program: saved?.program ?? next.adapter,
          model: saved?.model ?? "",
        };
      }
      localStorage.studioSettings = JSON.stringify(next);
      config(next);
    } catch {
      S("Settings could not be saved. Check local storage space.");
    }
  }
  const buildAction = useBuildQueue(desktop && home, lib, prefs, S);
  const selection = useRef("");
  selection.current = `${pi}/${ti}`;
  const past = useRef<Library[]>([]),
    future = useRef<Library[]>([]),
    cancel = useRef(new AbortController()),
    drag = useRef(-1),
    current = useRef(lib);
  current.current = lib;
  useEffect(() => {
    if (!desktop) return;
    let sequence = 0;
    async function refresh() {
      if (!home) return;
      const request = ++sequence;
      try {
        const { library } = await latestLibrary();
        if (library && request === sequence) setLib(library);
      } catch (e) {
        S(String(e));
      }
    }
    function sync(e: StorageEvent) {
      if (e.key === refreshKey) void refresh();
      if (e.key?.startsWith("studio.resume.")) setLib((l) => ({ ...l }));
      if (e.key === "studioSettings") config(preferences(e.newValue));
    }
    window.addEventListener("storage", sync);
    window.addEventListener("focus", refresh);
    return () => {
      sequence++;
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", refresh);
    };
  }, [home]);
  const [empty] = useState(() => ({
    project: blankProject(""),
    cursor: clip(defaults),
  }));
  const p = lib.projects[pi] ?? lib.projects[0] ?? empty.project,
    t = p.timelines[ti] ?? p.timelines[0],
    cs = t.clips,
    n = total(cs),
    frame = Math.max(0, Math.min(n - 1, pos)),
    {
      c,
      index,
      local: outputFrame,
      offset,
    } = n
      ? locate(cs, frame)
      : { c: empty.cursor, index: -1, local: 0, offset: 0 },
    local = sourceAt(c, outputFrame),
    s = c.scene;
  const liveTarget = useRef("");
  const proxy = useProxy(t, frame, play);
  liveTarget.current = JSON.stringify([
    home,
    tab,
    selection.current,
    c.id,
    prefs.mode,
    prefs.adapter,
    prefs.program,
    prefs.model,
  ]);
  const jump = (f: number) => {
    playing(false);
    F(Math.max(0, f));
  };
  function rememberPosition() {
    try {
      localStorage.lastTimeline = `${pi}/${ti}`;
      localStorage.setItem(
        resumeKey(p, pi),
        JSON.stringify({ timeline: ti, frame, opened: Date.now() }),
      );
    } catch {
      S("Could not remember the selected timeline.");
    }
  }
  useEffect(() => {
    if (!home && !play) rememberPosition();
  }, [home, pi, ti, frame, play, p.name]);
  function dashboard() {
    jump(frame);
    rememberPosition();
    if (desktop) {
      invoke("open_window", {
        project: null,
        name: "",
        timeline: 0,
        frame: 0,
      }).catch((e) => S(String(e)));
      return;
    }
    continueWith(null);
    showHome(true);
  }
  function enter(i: number, timeline = 0, at = 0) {
    if (desktop) {
      D("");
      if (i === slot) {
        T(timeline);
        jump(at);
        return;
      }
      invoke("open_window", {
        project: i,
        name: lib.projects[i].name,
        timeline,
        frame: at,
      }).catch((e) => S(String(e)));
      return;
    }
    if (i !== pi || timeline !== ti) {
      R(null);
      Q("");
    }
    P(i);
    T(timeline);
    jump(at);
    setFocus(false);
    magnify(1);
    D("");
    showHome(false);
  }
  const creating = useRef(false);
  async function createProject(next: Project) {
    if (desktop) {
      if (creating.current) return;
      creating.current = true;
      D("");
      B("Creating project…");
      try {
        const updated = await appendProject(next, +prefs.retention);
        if (home) {
          setLib(updated);
          setCreated(updated.projects.length - 1);
        }
        await invoke("open_window", {
          project: updated.projects.length - 1,
          name: next.name,
          timeline: 0,
          frame: 0,
        });
      } catch (e) {
        S(String(e));
      } finally {
        creating.current = false;
        B("");
      }
      return;
    }
    if (lib !== current.current) {
      S("Library changed. Please try again.");
      return;
    }
    store({ ...lib, projects: [...lib.projects, next] });
    enter(lib.projects.length);
  }
  async function generateProject(idea: string, audio: import("./buildState").DraftAudio) {
    if (!desktop) {
      S("Open the desktop app to use Video Agent.");
      return false;
    }
    if (busy || prefs.mode === "Manual") return false;
    setCreated(null);
    try {
      await appendProject(
        beginBuild(idea, prefs.mode === "Assisted", audio),
        +prefs.retention,
      );
      notifyLibrary();
      return true;
    } catch (e) {
      S(String(e));
      return false;
    }
  }
  function reset() {
    P(slot ?? 0);
    T(0);
    jump(0);
    R(null);
  }
  const serial = useRef(0);
  async function persist(next: Library, label: string | null = null) {
    const order = ++serial.current;
    saveState("Saving…");
    try {
      const data = JSON.stringify(next);
      try {
        localStorage.setItem(draftKey, data);
      } catch {
        localStorage.removeItem(draftKey);
        saveState("Saving without draft…");
      }
      if (await writer.write(data, label, +prefs.retention)) {
        if (localStorage.getItem(draftKey) === data)
          localStorage.removeItem(draftKey);
        saveState("Saved locally");
        return true;
      }
    } catch (e) {
      if (order === serial.current) {
        saveState("Retry save");
        S(String(e));
      }
      if (label) throw e;
    }
    return false;
  }
  function store(next: Library) {
    current.current = next;
    setLib(next);
    lastWrite.current = persist(next);
  }
  function edit(
    fn: (
      l: Library,
      p: (typeof lib.projects)[number],
      t: Timeline,
      c: (typeof cs)[number],
    ) => void,
    at = frame,
  ) {
    try {
      const l = structuredClone(lib),
        pr = l.projects[pi],
        tl = pr.timelines[ti];
      fn(l, pr, tl, tl.clips[index]);
      enforce(lib.projects[pi], pr);
      past.current.push(lib);
      past.current = past.current.slice(-60);
      future.current = [];
      store(l);
      jump(at);
      return true;
    } catch (e) {
      S(String(e));
      return false;
    }
  }
  function undo(back: boolean) {
    const next = (back ? past : future).current.pop();
    if (next) {
      (back ? future : past).current.push(lib);
      store(next);
      if (!next.projects[pi]?.timelines[ti]) reset();
      else jump(frame);
    }
  }
  function change(patch: Partial<Scene>, note = "Inspector") {
    edit((_, __, ___, c) => revise(c, patch, note));
  }
  function move(a: number, b: number) {
    if (a === b || b < 0 || b >= cs.length || a < 0) return;
    const temp = [...cs];
    temp.splice(b, 0, ...temp.splice(a, 1));
    edit(
      (_, __, t) => {
        t.clips = temp;
      },
      total(temp.slice(0, b)),
    );
  }
  useEffect(() => {
    if (!play) return;
    let start = performance.now(),
      active = true;
    const first = frame;
    let raf = 0;
    function tick() {
      const now = first + Math.floor((performance.now() - start) * 0.03);
      if (now >= n) {
        playing(false);
        F(n - 1);
        return;
      }
      F(now);
      raf = requestAnimationFrame(tick);
    }
    let audio: HTMLAudioElement | undefined;
    if (!silent && n <= 18000) {
      mix(t, sound(t))
        .then(async (bytes) => {
          if (!active) return;
          audio = new Audio(
            URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })),
          );
          audio.currentTime = first / 30;
          await audio.play();
          if (active) {
            start = performance.now();
            raf = requestAnimationFrame(tick);
          }
        })
        .catch((e) => {
          if (active) {
            playing(false);
            S(String(e));
          }
        });
    } else raf = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      if (audio) {
        audio.pause();
        URL.revokeObjectURL(audio.src);
      }
    };
  }, [play, silent, t, mode]);
  function toggle() {
    if (!play && frame === n - 1) F(0);
    playing(!play);
  }
  function switchSpace(name: Space) {
    playing(false);
    R(null);
    workspace.switchTo(name);
    magnify(1);
  }
  function resetSpace() {
    workspace.reset();
    magnify(1);
  }
  function fullscreen() {
    if (page) return;
    setFocus(!focus);
  }
  function toggleDock(side: "library" | "inspector" | "compact") {
    if (page) return;
    setFocus(false);
    update({ [side]: !visible[side] });
  }
  function scaleTimeline(factor: number) {
    update({ zoom: Math.max(1, Math.min(32, layout.zoom * factor)) });
  }
  function duplicate() {
    edit(
      (_, __, t) =>
        t.clips.splice(index + 1, 0, copyClip(c)),
      offset + length(c),
    );
  }
  const cut = () => edit((_, __, t) => split(t.clips, frame));
  function openModal(name: string) {
    jump(frame);
    D(name);
  }
  const studio = studios.find(
    (x) =>
      x.name === (modal === "Transition Editor" ? "Transition Studio" : modal),
  );
  function commands(): Command[] {
    return [
      { label: "Home · Project dashboard", run: dashboard },
      ...spaces.map((name) => ({
        label: `Workspace · ${name}`,
        run: () => switchSpace(name),
      })),
      { label: "Reset current workspace", run: resetSpace },
      { label: "Toggle focus mode", keys: "F", run: fullscreen },
      { label: "Toggle left panel", run: () => toggleDock("library") },
      { label: "Toggle right panel", run: () => toggleDock("inspector") },
      { label: "Toggle compact timeline", run: () => toggleDock("compact") },
      ...Object.keys(tools).map((name) => ({
        label: `Open ${name}${name === "Catalog" ? " · Asset Manager" : ""}`,
        run: () => select(name as keyof typeof tools),
      })),
      { label: "Open Video Agent", run: () => A(true) },
      { label: "Open Inspector", run: () => A(false) },
      ...[
        "Projects",
        ...(!busy
          ? [
              "Timeline Pro",
              "Compositing Studio",
              "Precision Editing",
              "Sequence Manager",
              "AI Editor",
              "Quality Inspector",
              "Keyframe Studio",
              "Speed Studio",
              "Graphics Studio",
              "Caption Studio",
              "Color Studio",
              ...(!c.media &&
              !c.locks.includes("Camera") &&
              !p.locks?.includes("Camera")
                ? ["Transition Editor"]
                : []),
            ]
          : []),
        ...(!busy && !p.locks?.includes("Audio")
          ? [
              "Sound Director",
              "Music Studio",
              "Audio Mastering",
              "Audio Timeline",
              "Comedy Sound Director",
              "Voice Studio",
              ...(t.cues?.length ? ["Voice Generation"] : []),
            ]
          : []),
        ...(!busy
          ? [
              "Component Locks",
              "Batch Production",
              "Production Automation",
              "Blender Integration",
            ]
          : []),
        ...(!busy ? ["Creative Feedback"] : []),
        ...(!busy && !c.media ? ["Clip Variations"] : []),
        ...(!busy && !p.locks?.includes("Timing") && !c.locks.includes("Timing")
          ? ["Precision Timing", ...(!c.media ? ["Seamless Continuation"] : [])]
          : []),
        ...(!busy && !p.locks?.includes("Sequence")
          ? [
              "Storyboard Studio",
              "Clip Generator",
              ...(t.board?.length ? ["Animatic Studio"] : []),
            ]
          : []),
        ...(!busy && !p.locks?.includes("Script")
          ? ["Script Studio", "Story Intelligence"]
          : []),
        ...(!busy && !p.locks?.includes("Bible")
          ? ["Idea Studio", "Research Studio", "Series Studio"]
          : []),
        ...(!busy &&
        !p.locks?.includes("Sequence") &&
        !p.locks?.includes("Format")
          ? ["Universal Framing"]
          : []),
        ...(!busy &&
        !c.media &&
        !c.locks.includes("Camera") &&
        !p.locks?.includes("Camera")
          ? ["Continuous Cinema"]
          : []),
        ...(!busy &&
        !c.media &&
        !c.locks.includes("Environment") &&
        !p.locks?.includes("Environment")
          ? ["Worlds", "World Builder", "World Continuity"]
          : []),
        ...studios
          .filter(
            (x) =>
              !busy &&
              !c.media &&
              !c.locks.includes(x.group) &&
              !p.locks?.includes(x.group),
          )
          .map((x) => x.name),
        ...(!busy &&
        !c.media &&
        !c.locks.includes("Performance") &&
        !p.locks?.includes("Performance")
          ? [
              "Rig Studio",
              "Expression Studio",
              "Speech Intelligence",
              "Motion Studio",
              "Acting Studio",
            ]
          : []),
        ...(!busy &&
        !c.media &&
        !c.locks.includes("Character") &&
        !p.locks?.includes("Character")
          ? ["Character Studio", "Wardrobe Studio"]
          : []),
        "Settings",
        ...(desktop ? ["Versions"] : []),
        ...(!busy ? ["Export"] : []),
      ].map((name) => ({ label: `Open ${name}`, run: () => openModal(name) })),
      {
        label: "Go to frame or timecode",
        keys: "G",
        run: () => openModal("Go to frame"),
      },
      { label: "Play / pause", keys: "Space", run: toggle },
      { label: "Mute / unmute preview", keys: "M", run: () => M(!mute) },
      { label: "Fit timeline", keys: "0", run: () => update({ zoom: 1 }) },
      { label: "Zoom in timeline", keys: "+", run: () => scaleTimeline(2) },
      { label: "Zoom out timeline", keys: "−", run: () => scaleTimeline(0.5) },
      { label: "Split shot at playhead", keys: "S", run: cut },
      { label: "Duplicate shot", keys: "Ctrl/⌘ D", run: duplicate },
      {
        label: "Save now",
        keys: "Ctrl/⌘ S",
        run: () => persist(current.current),
      },
      ...(past.current.length
        ? [{ label: "Undo", keys: "Ctrl/⌘ Z", run: () => undo(true) }]
        : []),
      ...(future.current.length
        ? [{ label: "Redo", keys: "Ctrl/⌘ Shift Z", run: () => undo(false) }]
        : []),
      ...p.timelines.map((tl, i) => ({
        label: `Timeline ${i + 1} · ${tl.name}`,
        run: () => {
          T(i);
          jump(0);
          R(null);
        },
      })),
      ...cs.map((a, i) => ({
        label: `Shot ${i + 1} · ${a.scene.title}`,
        run: () => choose(i),
      })),
    ];
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (home) return;
      if (e.defaultPrevented || e.isComposing || modal || e.altKey) return;
      const k = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (!n || page) {
        if (
          mod &&
          (k === "z" || k === "y") &&
          !(e.target as HTMLElement).closest(
            "input,textarea,select,[contenteditable]",
          )
        ) {
          e.preventDefault();
          undo(k === "z" && !e.shiftKey);
        }
        if (n && mod && k === "k") {
          e.preventDefault();
          openModal("Commands");
        }
        if (mod && k === "s") {
          e.preventDefault();
          void persist(current.current);
        }
        return;
      }
      if (mod && k === "k") {
        e.preventDefault();
        openModal("Commands");
        return;
      }
      if (!modal && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
        void persist(current.current);
        return;
      }
      const el = e.target as HTMLElement;
      if (el.closest("input,textarea,select,audio,video,[contenteditable]"))
        return;
      if (k === " " && el.closest("button,summary")) return;
      const actions: Record<string, () => void> = mod
        ? { z: () => undo(!e.shiftKey), y: () => undo(false), d: duplicate }
        : {
            " ": toggle,
            f: fullscreen,
            m: () => M(!mute),
            g: () => openModal("Go to frame"),
            s: cut,
            home: () => jump(0),
            end: () => jump(n - 1),
            arrowleft: () => jump(frame - (e.shiftKey ? 30 : 1)),
            arrowright: () =>
              jump(Math.min(n - 1, frame + (e.shiftKey ? 30 : 1))),
            "+": () => scaleTimeline(2),
            "=": () => scaleTimeline(2),
            "-": () => scaleTimeline(0.5),
            "0": () => update({ zoom: 1 }),
            ...(focus ? { escape: () => setFocus(false) } : {}),
          };
      if (Object.hasOwn(actions, k)) {
        e.preventDefault();
        if (!e.repeat || k.startsWith("arrow")) actions[k]();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function sequence(
    action: SequenceAction,
    name: string,
    source: number,
    last: number,
  ) {
    D("");
    if (action === "Open") {
      if (p.timelines[source]) {
        T(source);
        jump(0);
      }
      return;
    }
    if (action === "Duplicate") {
      if (edit((_, p, t) => p.timelines.push(duplicateSequence(t, name)), 0))
        T(p.timelines.length);
      return;
    }
    const target = selection.current;
    cancel.current = new AbortController();
    const signal = cancel.current.signal;
    void task("Building sequence…", async () => {
      const group = action === "Compound",
        refresh = action === "Refresh";
      const child = group
        ? compound(t, index, last, name)
        : p.timelines[source];
      const link = group ? p.timelines.length : source;
      checkNest(group ? [...p.timelines, child] : p.timelines, ti, link);
      const encoded = await render(child, B, signal, prefs.renderer, true);
      signal.throwIfAborted();
      const file = new File(
        [Uint8Array.from(atob(encoded), (s) => s.charCodeAt(0))],
        child.name + ".mp4",
        { type: "video/mp4" },
      );
      const movie = await importMovie(file);
      if (movie.frames !== total(child.clips))
        throw Error("Unexpected proxy duration");
      signal.throwIfAborted();
      if (current.current !== lib || selection.current !== target)
        throw Error("Timeline changed during render");
      const position = action === "Nest" ? index + 1 : index;
      const at = total(cs.slice(0, position));
      const ok = edit((_, p, t) => {
        if (group) p.timelines.push(child);
        nest(
          t,
          child,
          link,
          movie.media,
          position,
          group ? last - index + 1 : refresh ? 1 : 0,
          refresh,
        );
      }, at);
      return ok ? `Linked ${child.name} · ${movie.frames} frames` : "";
    });
  }
  async function ingest(file: File) {
    const target = selection.current;
    B("Importing…");
    try {
      const media = await engines.execute("media", "studio.media", {
        file,
        at: frame,
      });
      const movie = media.kind === "video" ? media : null;
      const track = media.kind === "audio" ? media.track : null;
      if (current.current !== lib || selection.current !== target)
        throw Error("Timeline changed during import. Retry.");
      if (
        !edit(
          (_, p, t) => {
            const asset = id();
            const origin = { asset, version: 1, global: false };
            if (movie) {
              const scene = {
                ...defaults,
                title: file.name.slice(0, 80),
                frames: movie.frames,
                volume: 1,
              };
              p.assets.push({
                id: asset,
                name: file.name,
                kind: "Clip",
                scene,
                media: movie.media,
              });
              t.clips.push({
                ...clip(scene),
                media: movie.media,
                origins: { Clip: origin },
              });
            } else if (track) {
              p.assets.push({
                id: asset,
                name: track.name,
                kind: "Sound",
                scene: defaults,
                sound: { key: track.key, volume: track.volume },
              });
              (t.tracks ??= []).push({ ...track, origin });
            }
          },
          movie ? n : frame,
        )
      )
        return;
      S(
        movie && !movie.media.audio
          ? "Imported without audio: silent or unsupported audio stream."
          : "",
      );
    } catch (e) {
      S(String(e));
    } finally {
      B("");
    }
  }
  async function task(label: string, fn: () => Promise<string>) {
    if (!desktop) {
      S("Open the desktop app for native tools.");
      return;
    }
    B(label);
    S("");
    try {
      const message = await fn();
      if (message) S(message);
    } catch (e) {
      S(String(e));
    } finally {
      B("");
    }
  }
  function accept(d: NonNullable<typeof draft>) {
    if (d.base !== current.current || d.clip !== liveTarget.current) {
      S("Selection or project changed. Request a fresh revision.");
      return;
    }
    if (
      !edit(
        (_, p, t, c) => {
          const applied = execute(p, ti, index, d.data, d.note, d.step);
          p.chat.push(d.note, `${d.data.message}\nStudio · ${applied}`);
          if (c && tab !== "Script" && tab !== "Catalog") c.notes.push(d.note);
        },
        d.step ? 0 : frame,
      )
    )
      return;
    R(null);
    Q("");
    if (d.data.plan || d.step) {
      const base = current.current;
      const timeline = base.projects[pi].timelines[ti];
      const plan = timeline.plan!;
      const anchor = timeline.clips.findIndex((a) => a.id === plan.anchor);
      if (anchor >= 0) jump(total(timeline.clips.slice(0, anchor)));
      if (plan.results.length === plan.tasks.length) {
        S("Plan complete. Review the timeline and quality flags.");
        return;
      }
      if (prefs.mode === "Autonomous") {
        lastWrite.current.then((saved) => {
          if (
            saved &&
            base === current.current &&
            d.clip === liveTarget.current
          )
            continueWith({ base, target: d.clip });
          else
            S(
              "Plan paused. Check the save status and selection before resuming.",
            );
        });
      }
    }
  }
  useEffect(() => {
    if (!continuation || busy) return;
    continueWith(null);
    if (
      continuation.base === current.current &&
      continuation.target === liveTarget.current &&
      prefs.mode === "Autonomous"
    )
      ask("step");
    else S("Plan paused after a change to the project or selection.");
  }, [continuation, busy]);
  function stopAgent() {
    const active = activeAgent.current;
    if (!active) return;
    active.cancelled = true;
    streamText("Cancelling…");
    invoke("cancel_agent", { job: active.job }).catch((e) => S(String(e)));
  }
  function ask(
    kind: "request" | "plan" | "step" | "direct" = "request",
    prompt = prompts[promptKey] ?? "",
  ) {
    if (activeAgent.current || busy || !desktop) {
      if (!desktop) S("Open the desktop app for terminal agents.");
      return;
    }
    const step = kind === "step",
      planning = kind === "plan",
      plan = t.plan;
    const directing = kind === "direct";
    if (
      (!n && (!page || kind !== "request")) ||
      (!step && !directing && !prompt.trim()) ||
      prefs.mode === "Manual"
    )
      return;
    if (
      step &&
      (!plan ||
        plan.anchor !== c.id ||
        plan.results.length >= plan.tasks.length)
    )
      return;
    jump(frame);
    const note = directing
      ? `Direct all shot visuals. ${prompt}`
      : step
        ? `Step ${plan!.results.length + 1}: ${taskRequest(plan!).step.instruction}`
        : `${page ? tab : s.title + " · F" + local}: ${prompt}`;
    const context = {
      ...creativeContext(lib, pi, ti, index),
      task: step ? taskRequest(plan!) : undefined,
      brief: p.bible,
      timeline: t.name,
      ratio: t.ratio,
      script: t.script,
      shots: cs.map((c, index) => ({
        index,
        title: c.scene.title,
        visuals: {
          actor: c.scene.actor,
          castMode: c.scene.castMode,
          setting: c.scene.setting,
          backdrop: c.scene.backdrop,
          layers: c.scene.world?.map((n) => n.name),
          prop: c.scene.prop,
          camera: c.scene.camera,
          cameraMove: c.scene.cameraMove,
          framing: c.scene.framing,
          script: c.scene.script,
        },
        start: c.start,
        end: c.end,
        locks: c.locks,
      })),
      series: p.timelines.map((e) => e.name),
      selectedIndex: index,
      playhead: frame,
      sourceFrame: local,
      notes: c.notes,
      quality: check(t),
      selected: n ? s : undefined,
      locks: c.locks,
      assets: p.assets.flatMap((a, index) =>
        a.archived
          ? []
          : [
              {
                index,
                kind: a.kind,
                name: a.name,
                version: version(a),
                tags: a.tags,
                description: a.description,
                look: a.sound ? undefined : a.scene,
              },
            ],
      ),
      history: p.chat.slice(-6),
      note,
    };
    const directive =
      tab === "Script"
        ? "Script workspace. Return only message and optionally script (full revised timeline text). Do not modify shots or assets."
        : tab === "Catalog"
          ? `Catalog workspace. Return message and assets for creation requests. ${castDirection} For environments you may supply top-level drawings with layers in assets[].look. Do not modify shots or script.`
          : !n
            ? "Empty storyboard. Return message and optionally shots with full scene fields and original drawings/layers. No other commands."
            : directing
              ? "Redesign the visuals of the entire current timeline from the spoken beats. Return only message, reusable drawings, and tools with exactly one clip.revise per non-imported index. For each, compose specific layered art, choose cast visibility, prop None unless intentional, acting and camera movement. Preserve existing identities where appropriate. Never change title, prompt, captions, script, timing or audio. Respect locks."
              : planning
                ? "Return ONLY message and plan. Break the goal into 1–8 ordered tasks with one measurable output per task. Use script to change timeline text, catalog to create assets, shots to append shots, edit to revise or reorder shots, format to change ratio, series to create timelines, notes to add frame notes, memory to remember a decision. Refer to existing shots by index. Do not request changes to locked components."
                : step
                  ? `Execute only task.step now. Return message and changes using only these fields or tools: ${stepOutputs[taskRequest(plan!).step.action].join(", ")}. Keep the selected anchor shot.`
                  : "Respond directly. Do not include plan.";
    const request = `${instructions}\n${directive} Use the explicit asset index, not its position. catalog.use places Sound at the target shot start. catalog.version saves the indexed shot as a new version of an existing non-Sound asset only when requested. Use creative preferences and continuity as guidance. Project locks apply across existing shots and timelines. Only use remember when explicitly asked to retain a decision. It appends to the chosen scope. Bible lock protects project and series memory.\n${JSON.stringify(context)}`;
    const target = liveTarget.current;
    const active = { job: id(), cancelled: false };
    activeAgent.current = active;
    R(null);
    streamText("Starting CLI…");
    task(
      planning
        ? "Planning…"
        : step
          ? `Step ${plan!.results.length + 1} of ${plan!.tasks.length}…`
          : "Video Agent running…",
      async () => {
        try {
          const raw = await runAgent(prefs, request, active.job, (text) => {
            if (!active.cancelled) streamText(text);
          });
          if (active.cancelled) return "Cancelled. No changes applied.";
          if (current.current !== lib || liveTarget.current !== target)
            throw Error(
              "Selection, mode or project changed. Send again for the current shot.",
            );
          const parse = (text: string) => {
            const result = new ResponseStream(prefs.adapter).finish(text);
            if (tab === "Catalog") checkCast(result.assets, prompt);
            return result;
          };
          let data;
          try {
            data = parse(raw);
          } catch (err) {
            if (tab !== "Catalog") throw err;
            streamText("Refining the design…");
            const retry = await runAgent(
              prefs,
              request +
                `\nCorrect the previous invalid design. Validation: ${String(err).slice(0, 520)}`,
              active.job,
              (text) => {
                if (!active.cancelled) streamText(text);
              },
            );
            if (active.cancelled) return "Cancelled. No changes applied.";
            if (current.current !== lib || liveTarget.current !== target)
              throw Error("Project changed. Send again.");
            data = parse(retry);
          }
          if (tab === "Script" || tab === "Catalog") {
            const allowed = tab === "Script" ? "script" : "assets";
            if (Object.keys(data).some((k) => k !== "message" && k !== allowed))
              throw Error(
                `This request includes edits outside ${tab}. No changes applied.`,
              );
          }
          if (directing) checkVisualPass(data, t);
          if (planning !== !!data.plan)
            throw Error(
              planning
                ? "Expected a task plan. No changes applied."
                : "Unexpected plan. Use Plan to create one.",
            );
          const d = {
            data,
            base: lib,
            clip: target,
            note,
            summary: preview(p, ti, index, data, note, step),
            step,
          };
          if (
            prefs.mode === "Autonomous" &&
            !(
              tab === "Catalog" &&
              data.assets?.some((a) => a.kind === "Character")
            )
          )
            accept(d);
          else R(d);
          return "";
        } finally {
          activeAgent.current = null;
          streamText("");
        }
      },
    );
  }
  const issues = check(t);
  const visibleShots = windowed(cs, index);
  const choose = (i: number) => {
    if (tab === "Storyboard") {
      inspectItem(true);
      R(null);
    }
    jump(total(cs.slice(0, i)));
  };
  const itemOptions = { prefs, busy: !!busy, brief: p.bible, settings: () => D("Settings") };
  useLiveBridge(async (call, scene) => {
    const { name, args: a } = call;
    if (name === "audio_agent_status") return discoverAudio();
    if (name === "audio_job_status")
      return audioCall("get_job_status", { job: a.job });
    if (name === "studio_status")
      return {
        window: slot === null ? "main" : `project-${slot}`,
        tab: home ? "Dashboard" : tab,
        modal,
        mode: prefs.mode,
        adapter: prefs.adapter,
        busy,
        status,
        saving,
        timeline: ti,
        clip: index,
        frame,
        playing: play,
      };
    if (
      name === "ui_inspect" ||
      name === "ui_action" ||
      name === "capture_canvas"
    )
      return uiCommand(call);
    if (home) {
      if (name === "describe_schema") return describe(a.type, a.field);
      if (name === "create_template") return createTemplate(a);
      if (name === "list_templates")
        return {
          templates: [...templates, ...savedTemplates().custom].filter((v) =>
            [v.name, v.category, v.story]
              .join(" ")
              .toLowerCase()
              .includes(a.search?.toLowerCase() ?? ""),
          ),
        };
      if (
        name === "create_project" ||
        name === "use_template" ||
        name === "import_scene"
      ) {
        let next: Project;
        if (name === "import_scene")
          next = await importScene(scene, async (key) => {
            if (!(await get(key))) throw Error("Missing local media: " + key);
          });
        else {
          let idea = name === "create_project" ? a.idea : undefined;
          let template;
          if (name === "use_template") {
            const b = [...templates, ...savedTemplates().custom].find(
              (v) => v.id === a.id,
            );
            if (!b) throw Error("Unknown template");
            template = briefSchema.strict().parse({ ...b, ...a.overrides });
            idea = promptFor(template);
          }
          if (idea && prefs.mode === "Manual")
            throw Error("Enable Assisted or Autonomous mode in Studio first.");
          next = idea
            ? beginBuild(
                idea,
                prefs.mode === "Assisted",
                name === "create_project" ? a.audio : template?.audio,
              )
            : blankProject("Untitled");
          if (template) {
            next.name = template.name;
            next.timelines[0].ratio = template.ratio;
          }
          if (name === "create_project") {
            next.name = a.name;
            if (a.ratio) next.timelines[0].ratio = a.ratio;
          }
          if (next.build)
            next.build.requested = {
              name: next.name,
              ratio: name === "create_project" ? a.ratio : template?.ratio,
            };
        }
        const updated = await appendProject(next, +prefs.retention);
        notifyLibrary();
        return {
          project: updated.projects.length - 1,
          name: next.name,
          status: next.build?.status ?? "ready",
        };
      }
      const saved = (await latestLibrary()).library;
      if (!saved) throw Error("No library");
      if (name === "list_projects")
        return {
          projects: saved.projects.map((v, i) => ({
            project: i,
            name: v.name,
            timelines: v.timelines.length,
            stage: v.build?.stage,
            status: v.build?.status ?? "ready",
          })),
        };
      if (
        name === "open_project" ||
        name === "build_status" ||
        name === "control_build"
      ) {
        const target = saved.projects[a.project];
        if (!target) throw Error("Unknown project");
        if (name === "open_project") {
          const timeline = a.timeline ?? 0;
          if (!target.timelines[timeline]) throw Error("Unknown timeline");
          await invoke("open_window", {
            project: a.project,
            name: target.name,
            timeline,
            frame: a.frame ?? 0,
          });
          return { window: `project-${a.project}`, draft: !!target.build };
        }
        if (name === "control_build") {
          const b = target.build;
          if (
            !b ||
            !(
              a.action === "pause"
                ? ["running", "queued"]
                : ["paused", "failed"]
            ).includes(b.status)
          )
            throw Error("Action unavailable for this build stage.");
          await buildAction(
            a.project,
            target,
            a.action === "retry" ? "resume" : a.action,
          );
        }
        const current = (await latestLibrary()).library!.projects[a.project];
        return {
          name: current.name,
          build: current.build ?? null,
          shots: current.timelines[0].clips.length,
        };
      }
      throw Error("Open the project first.");
    }
    const selected = "timeline" in a ? (a.timeline ?? ti) : ti;
    const timeline = p.timelines[selected];
    if (!timeline) throw Error("Unknown timeline");
    if (name === "list_commands")
      return {
        commands: commands().map(({ label, keys }) => ({ label, keys })),
      };
    if (name === "agent_status")
      return {
        running: !!activeAgent.current,
        progress: output,
        proposal: draft?.data,
        chat: p.chat.slice(-12),
        status,
      };
    if (name === "cancel_agent") {
      if (!activeAgent.current) throw Error("No running agent");
      stopAgent();
      return { stopping: true };
    }
    if (name === "render_status") return { jobs };
    if (name === "control_render") {
      const j = jobs.find((j) => j.id === a.job);
      if (
        !j ||
        !(
          a.action === "resume"
            ? ["Paused"]
            : a.action === "pause"
              ? ["Running", "Queued"]
              : ["Paused", "Running", "Queued"]
        ).includes(j.state)
      )
        throw Error("Render action unavailable");
      queue[a.action](a.job);
      return { job: a.job, action: a.action };
    }
    if (name === "project_history")
      return {
        revisions: await revisions(),
        undo: past.current.length,
        redo: future.current.length,
      };
    if (name === "preview_frame") {
      if (a.frame >= total(timeline.clips))
        throw Error("Frame outside timeline");
      const { c: shot, local } = locate(timeline.clips, a.frame);
      if (shot.media) throw Error("Use the editor preview for imported media");
      const canvas = document.createElement("canvas"),
        [w, h] = sizes[timeline.ratio];
      canvas.width = a.width ?? 640;
      canvas.height = Math.round((canvas.width * h) / w);
      draw(canvas, shot.scene, sourceAt(shot, local));
      return { png: canvas.toDataURL().split(",")[1] };
    }
    if (name === "export_scene") return compile(timeline);
    if (reads.has(name)) return projectTool(call, lib, pi, ti, index);
    if (busy || modal || current.current !== lib)
      throw Error("Finish the active dialog or operation first.");
    if (name === "import_audio_export") {
      if (p.locks?.some((k) => k === "Catalog" || k === "Audio"))
        throw Error("Catalog or audio is locked");
      const file = await audioFile(a.job, a.name);
      const { key } = await storeTrack(file, 0);
      if (current.current !== lib)
        throw Error("Project changed. Retry the import.");
      const asset = id();
      if (
        !edit((_, pr) =>
          pr.assets.push({
            id: asset,
            name: a.name,
            kind: "Sound",
            scene: defaults,
            sound: { key, volume: 0.8 },
          }),
        ) ||
        !(await lastWrite.current)
      )
        throw Error("Audio import not confirmed.");
      return { index: p.assets.length, id: asset };
    }
    if (
      name === "assign_sound" &&
      (a.role === "Dialogue" || a.role === "Narration")
    ) {
      const shot = timeline.clips[a.clip ?? -1],
        key = p.assets[a.sound]?.sound?.key;
      if (!shot || !key) throw Error("Choose a clip and a project recording");
      const duration = (await decode(await source(key))).duration;
      if (
        duration * 30 >
        Math.min(a.frames ?? 18000, length(shot) - (a.offset ?? 0)) + 0.0001
      )
        throw Error("Recording exceeds the dialogue slot.");
      if (current.current !== lib) throw Error("Project changed. Retry.");
    }
    if (name === "ask_agent") {
      if (prefs.mode === "Manual" || (!n && !page))
        throw Error("Choose an enabled workspace and agent mode.");
      if (tab === "Storyboard") inspectItem(false);
      A(true);
      ask("request", a.request);
      return { started: true };
    }
    if (name === "render_mp4") {
      if (!timeline.clips.length) throw Error("Add a shot before rendering.");
      const job = await enqueue(queue, {
        timeline: structuredClone(timeline),
        slot: pi,
        backend: prefs.renderer,
        stamp: new Date().toISOString(),
      });
      return { job };
    }
    if (name === "playback") {
      const at = a.frame ?? (selected === ti ? frame : 0);
      if (at >= total(timeline.clips)) throw Error("Frame outside timeline");
      T(selected);
      jump(at);
      select("Timeline");
      playing(a.action === "play");
      return { timeline: selected, frame: at, playing: a.action === "play" };
    }
    if (name === "run_command") {
      const command = commands().find((c) => c.label === a.label);
      if (
        !command ||
        (!n &&
          ![
            "Open Timeline",
            "Open Storyboard",
            "Open Script",
            "Open Catalog · Asset Manager",
          ].includes(a.label))
      )
        throw Error("Unavailable command.");
      command.run();
      return { command: a.label };
    }
    if (name === "propose_character") {
      const prior = a.asset === undefined ? undefined : p.assets[a.asset];
      if (
        a.asset !== undefined &&
        (prior?.kind !== "Character" || prior.archived)
      )
        throw Error("Select an active character");
      if (p.locks?.includes("Catalog"))
        throw Error("Project catalog is locked");
      const design = schema.parse({
        ...defaults,
        prop: "None",
        action: "Idle",
        ...prior?.scene,
        ...a.look,
        actor: a.name,
        title: a.name,
        castMode: "On screen",
      });
      offerCharacter({ scene: design, asset: a.asset, base: lib });
      openModal("Review MCP character");
      return { awaitingApproval: true, name: a.name };
    }
    if (name === "history_action") {
      if (!(a.action === "undo" ? past : future).current.length)
        throw Error("No matching transaction");
      undo(a.action === "undo");
    } else {
      const next = structuredClone(lib);
      const result = mutateProject(call, next, pi, ti, index);
      const validated = librarySchema.parse(next);
      if (
        !edit((l) => {
          l.projects[pi] = validated.projects[pi];
          l.global = validated.global;
        })
      )
        throw Error("Edit rejected by Studio");
      if (!(await lastWrite.current))
        throw Error("Edit not confirmed on disk. Inspect save status.");
      return result;
    }
    if (!(await lastWrite.current))
      throw Error("History change not confirmed on disk");
    return { saved: true };
  });
  const deletionBlock = busy
    ? "Task in progress"
    : c.locks.length || p.locks?.includes("Sequence")
      ? "Clip or sequence locked"
      : t.plan?.anchor === c.id
        ? "Clear the active plan first"
        : "";
  function deleteSelected() {
    if (!n || deletionBlock) return;
    if (
      edit(
        (_, __, tl) => tl.clips.splice(index, 1),
        index === cs.length - 1
          ? Math.max(0, offset - length(cs[index - 1] ?? c))
          : offset,
      )
    ) {
      R(null);
      continueWith(null);
    }
  }
  function field(k: keyof Scene) {
    if (
      k === "puppet" ||
      k === "castBeats" ||
      k === "partner" ||
      k === "ensemble" ||
      k === "flightKeys"
    )
      return null;
    if (k === "world" || k === "space") return null;
    const raw = schema.shape[k];
    const spec = raw instanceof z.ZodOptional ? raw.unwrap() : raw;
    const v =
      s[k] ??
      (spec instanceof z.ZodEnum
        ? spec.options[0]
        : k === "actorScale" || k === "propScale"
          ? 1
          : 0);
    const input =
      spec instanceof z.ZodEnum ? (
        <select
          value={String(v)}
          onChange={(e) => change({ [k]: e.target.value })}
        >
          {spec.options.map((opt) => (
            <option key={opt}>{opt}</option>
          ))}
        </select>
      ) : typeof v === "boolean" ? (
        <input
          type="checkbox"
          checked={v}
          onChange={(e) => change({ [k]: e.target.checked })}
        />
      ) : typeof v === "number" ? (
        <input
          type="number"
          step={k === "frames" || k === "x" ? 1 : 0.1}
          defaultValue={v}
          onBlur={(e) => {
            if (+e.target.value !== v) change({ [k]: +e.target.value });
          }}
        />
      ) : ["hair", "coat", "skin", "sky", "glow"].includes(k) ? (
        <input
          type="color"
          defaultValue={v}
          onBlur={(e) => {
            if (e.target.value !== v) change({ [k]: e.target.value });
          }}
        />
      ) : (
        <textarea
          rows={k === "prompt" || k === "script" ? 3 : 1}
          maxLength={k === "actor" ? 48 : k === "title" ? 80 : undefined}
          value={v}
          onChange={(e) => {
            if (k !== "actor" || e.target.value)
              change({ [k]: e.target.value });
          }}
        />
      );
    return (
      <label
        key={
          typeof v === "number" ||
          ["hair", "coat", "skin", "sky", "glow"].includes(k)
            ? k + v
            : k
        }
      >
        {k === "script" ? "Caption text" : k}
        {input}
      </label>
    );
  }
  return (
    <div
      className={`studio${focus && !page ? " focus" : ""}`}
      style={{
        gridTemplateRows: `60px minmax(0,1fr) ${timelineView && n ? panel.bottom : 0}px`,
      }}
    >
      {home ? (
        <Dashboard
          projects={lib.projects}
          legacy={resume}
          resume={prefs.resume === "On"}
          busy={busy}
          buildAction={buildAction}
          created={created}
          dismiss={() => setCreated(null)}
          mode={prefs.mode}
          adapter={prefs.adapter}
          open={enter}
          modal={D}
          generate={generateProject}
        />
      ) : (
        <>
          <header className="top">
            <button
              className="home-link"
              title="Home · All projects"
              aria-label="Home"
              onClick={dashboard}
            >
              <img
                src={new URL("../icon.svg", import.meta.url).href}
                width="32"
                alt=""
              />
              Home
            </button>
            <strong>Veenara Film</strong>
            <i />
            <button
              className="project-name"
              title={p.name}
              onClick={() => D("Projects")}
            >
              <FolderOpen />
              <span>{p.name}</span>
            </button>
            <button
              title="Save now (Ctrl/Cmd+S)"
              onClick={() => persist(current.current)}
            >
              <small>{saving}</small>
            </button>
            {desktop && (
              <button
                title="Project versions"
                onClick={() => {
                  jump(frame);
                  D("Versions");
                }}
              >
                <History />
                Versions
              </button>
            )}
            <div className="grow" />
            <button disabled={!!busy} onClick={() => openModal("Worlds")}>
              Worlds
            </button>
            {!!n && (
              <>
                <select
                  aria-label="Workspace"
                  value={workspace.active}
                  onChange={(e) => switchSpace(e.target.value as Space)}
                >
                  {spaces.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                <button title="Reset current workspace" onClick={resetSpace}>
                  <RotateCcw />
                </button>
                <button
                  title="Commands (Ctrl/Cmd+K)"
                  className="command-button"
                  onClick={() => openModal("Commands")}
                >
                  <Search />
                  <span>Commands</span>
                  <kbd>⌘/Ctrl K</kbd>
                </button>
                {!page && (
                  <>
                    <button
                      title="Toggle left panel"
                      aria-pressed={visible.library}
                      onClick={() => toggleDock("library")}
                    >
                      <PanelLeft />
                    </button>
                    <button
                      title="Toggle right panel"
                      aria-pressed={visible.inspector}
                      onClick={() => toggleDock("inspector")}
                    >
                      <PanelRight />
                    </button>
                  </>
                )}
                {!workspace.saved && <small>Layout unsaved</small>}
              </>
            )}
            <button
              title="Undo"
              disabled={!past.current.length}
              onClick={() => undo(true)}
            >
              <Undo2 />
            </button>
            <button
              title="Redo"
              disabled={!future.current.length}
              onClick={() => undo(false)}
            >
              <Redo2 />
            </button>
            <button title="Agent settings" onClick={() => D("Settings")}>
              <Settings />
            </button>
            <button
              className="accent"
              onClick={() => D("Export")}
              disabled={!n || !!busy}
            >
              <Download /> Export{pending ? ` · ${pending}` : ""}
            </button>
          </header>
          {!n && !page ? (
            <main style={{ gridTemplateColumns: "76px minmax(0,1fr)" }}>
              {navigation()}
              <div className="blank-editor">
                <div>
                  <small>{t.ratio} · 0 shots · 0 frames</small>
                  <h1>Start your timeline</h1>
                  <p>
                    Add a shot, generate a clip from a description, or import a
                    video.
                  </p>
                  <div className="first-actions">
                    <button
                      className="accent"
                      disabled={!!busy || p.locks?.includes("Sequence")}
                      onClick={() => openModal("Video Agent · Next clip")}
                    >
                      <Sparkles />
                      Create with Video Agent
                    </button>
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        edit(
                          (_, __, tl) =>
                            tl.clips.push(
                              clip({
                                ...defaults,
                                title: "Shot 01",
                                prompt: "",
                                prop: "None",
                                action: "Idle",
                              }),
                            ),
                          0,
                        )
                      }
                    >
                      <Plus />
                      Add first shot
                    </button>
                    <button
                      disabled={!!busy}
                      onClick={() => D("Clip Generator")}
                    >
                      Clip Generator
                    </button>
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        document.getElementById("first-video")?.click()
                      }
                    >
                      Import video
                    </button>
                    <input
                      hidden
                      id="first-video"
                      type="file"
                      accept="video/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void ingest(file);
                      }}
                    />
                  </div>
                  <button disabled={!!busy} onClick={() => D("Script Studio")}>
                    {t.script ? "Edit script" : "Write a script"}
                  </button>
                  {t.script.trim() && (
                    <button
                      disabled={!!busy}
                      onClick={() => D("Storyboard Studio")}
                    >
                      Review storyboard
                    </button>
                  )}
                  {t.script.trim() && (
                    <button
                      disabled={!!busy}
                      onClick={() => D("Production Automation")}
                    >
                      Run production
                    </button>
                  )}
                </div>
                <div className="blank-track">
                  <select
                    aria-label="Timeline"
                    value={ti}
                    onChange={(e) => {
                      T(+e.target.value);
                      jump(0);
                    }}
                  >
                    {p.timelines.map((v, i) => (
                      <option key={i} value={i}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  <span>V1</span>
                  <div />
                </div>
              </div>
            </main>
          ) : (
            <>
              <main
                className={page ? "work-page" : undefined}
                data-view={tab}
                style={{
                  gridTemplateColumns: page
                    ? `76px minmax(0,1fr) clamp(310px,26vw,440px)`
                    : `${focus ? 0 : 76}px ${panel.left}px minmax(0,1fr) ${panel.right}px`,
                }}
              >
                {navigation()}
                <aside inert={!page && !visible.library}>
                  {!page && visible.library && workspace.handle("left")}
                  <header>
                    <strong>{timelineView ? "Clips" : tab}</strong>
                    <div className="grow" />
                    {page && (
                      <select
                        aria-label="Timeline"
                        value={ti}
                        onChange={(e) => {
                          T(+e.target.value);
                          jump(0);
                          R(null);
                        }}
                      >
                        {p.timelines.map((v, i) => (
                          <option key={i} value={i}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {tab === "Catalog" && !!n && (
                      <select
                        aria-label="Target clip"
                        value={index}
                        onChange={(e) => choose(+e.target.value)}
                      >
                        {cs.map((shot, i) => (
                          <option key={shot.id} value={i}>
                            {i + 1}. {shot.scene.title}
                          </option>
                        ))}
                      </select>
                    )}
                    {(tab === "Storyboard" || timelineView) && (
                      <button
                        className={page ? "accent" : undefined}
                        title="New clip"
                        aria-label="Create next clip with Video Agent"
                        disabled={!!busy || p.locks?.includes("Sequence")}
                        onClick={() => openModal("Video Agent · Next clip")}
                      >
                        <Plus />
                        {page && "New clip"}
                      </button>
                    )}
                  </header>
                  <section key={tab + pi + ":" + ti}>
                    {tab === "Storyboard" && (
                      <details className="story-tools">
                        <summary>Storyboard tools &amp; integrations</summary>
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy}
                            onClick={() => openModal("Plugin System")}
                          >
                            Plugin System
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy}
                            onClick={() => openModal("HyperFrames Integration")}
                          >
                            HyperFrames Integration
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy}
                            onClick={() => openModal("ComfyUI Integration")}
                          >
                            ComfyUI Integration
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy}
                            onClick={() => openModal("Blender Integration")}
                          >
                            Blender Integration
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy || p.locks?.includes("Sequence")}
                            onClick={() => openModal("Production Automation")}
                          >
                            Production Automation
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy}
                            onClick={() => openModal("Batch Production")}
                          >
                            Batch Production
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy || p.locks?.includes("Sequence")}
                            onClick={() => openModal("Clip Generator")}
                          >
                            Clip Generator
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={
                              !!busy ||
                              !t.board?.length ||
                              p.locks?.includes("Sequence")
                            }
                            onClick={() => openModal("Animatic Studio")}
                          >
                            Animatic Studio
                          </button>
                        )}
                        {tab === "Storyboard" && (
                          <button
                            disabled={!!busy || p.locks?.includes("Sequence")}
                            onClick={() => openModal("Storyboard Studio")}
                          >
                            Storyboard Studio
                          </button>
                        )}
                      </details>
                    )}
                    {tab === "Storyboard" && !n && (
                      <div className="empty-story">
                        <Clapperboard />
                        <h2>Start your storyboard</h2>
                        <p>
                          Describe the first clip or write a script to plan the
                          story.
                        </p>
                        <button
                          className="accent"
                          onClick={() => openModal("Video Agent · Next clip")}
                          disabled={!!busy || p.locks?.includes("Sequence")}
                        >
                          <Sparkles />
                          Create with Video Agent
                        </button>
                        <button onClick={() => select("Script")}>
                          Write a script
                        </button>
                      </div>
                    )}
                    {(tab === "Storyboard" || timelineView) && (
                      <>
                        {!!visibleShots.before && (
                          <button
                            onClick={() => choose(visibleShots.first - 1)}
                          >
                            Earlier clips
                          </button>
                        )}
                        <div className="story-grid">
                          {visibleShots.items.map(({ a, i }) => (
                            <div className="story-card" key={a.id}>
                              <button
                                className={
                                  "shot " + (index === i ? "selected" : "")
                                }
                                onClick={() => choose(i)}
                                draggable
                                onDragStart={() => (drag.current = i)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => move(drag.current, i)}
                              >
                                <Frame
                                  media={a.media}
                                  s={a.scene}
                                  width={page ? 480 : 224}
                                  ratio={t.ratio}
                                  f={Math.floor((a.start + a.end) / 2)}
                                />
                                <span>
                                  {i + 1}. {a.scene.title}
                                  <small>
                                    {length(a)}f · {(length(a) / 30).toFixed(2)}
                                    s
                                  </small>
                                  {page && (
                                    <small className="story-line">
                                      {a.scene.script || a.scene.prompt}
                                    </small>
                                  )}
                                </span>
                              </button>
                              {index === i && (
                                <button
                                  className="delete-shot"
                                  title={
                                    deletionBlock || `Delete ${a.scene.title}`
                                  }
                                  disabled={!!deletionBlock}
                                  onClick={deleteSelected}
                                >
                                  <Trash2 />
                                  Delete clip
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        {!!visibleShots.after && (
                          <button onClick={() => choose(visibleShots.last + 1)}>
                            Later clips
                          </button>
                        )}
                      </>
                    )}
                    {tab === "Catalog" && (
                      <>
                        <details>
                          <summary>
                            Import & audio tracks · {t.tracks?.length ?? 0}
                          </summary>
                          <input
                            aria-label="Import media"
                            type="file"
                            style={{ width: "100%" }}
                            accept="video/mp4,video/webm,audio/*"
                            disabled={!!busy}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) ingest(file);
                              e.target.value = "";
                            }}
                          />
                          <p>
                            Video appends a shot. Audio starts at the playhead.
                          </p>
                          {!!n && (
                            <>
                              <h4>Proxy Engine</h4>
                              <select
                                aria-label="Proxy mode"
                                value={proxy.mode}
                                onChange={(e) =>
                                  proxy.select(e.target.value as ProxyMode)
                                }
                              >
                                <option>Auto</option>
                                <option>Original</option>
                                <option>Proxy</option>
                              </select>
                              {proxy.progress ? (
                                <button onClick={proxy.stop}>
                                  Cancel proxy
                                </button>
                              ) : proxy.count ? (
                                <button onClick={proxy.drop}>
                                  Discard proxy
                                </button>
                              ) : (
                                <button
                                  disabled={!!busy}
                                  onClick={() => void proxy.build()}
                                >
                                  Build preview proxy
                                </button>
                              )}
                              <p aria-label="Proxy status">
                                {proxy.error ||
                                  proxy.progress ||
                                  (proxy.count
                                    ? `${proxy.count} frames · ${proxy.src ? "Proxy" : "Original"}`
                                    : "Original · build to accelerate playback and scrubbing")}
                              </p>
                              <button
                                disabled={
                                  !!busy ||
                                  p.locks?.some(
                                    (k) =>
                                      k === "Timing" ||
                                      k === "Sequence" ||
                                      k === "Audio",
                                  )
                                }
                                onClick={() => openModal("AI Editor")}
                              >
                                AI Editor
                              </button>
                              <button
                                disabled={!!busy || p.locks?.includes("Audio")}
                                onClick={() => openModal("Audio Timeline")}
                              >
                                Audio Timeline
                              </button>
                              <button
                                disabled={
                                  !!busy ||
                                  c.locks.includes("Lighting") ||
                                  p.locks?.includes("Lighting")
                                }
                                onClick={() => openModal("Color Studio")}
                              >
                                Color Studio
                              </button>
                              <button
                                disabled={!!busy}
                                onClick={() => openModal("Caption Studio")}
                              >
                                Caption Studio
                              </button>
                              <button
                                disabled={!!busy}
                                onClick={() => openModal("Graphics Studio")}
                              >
                                Graphics Studio
                              </button>
                              <button
                                disabled={!!busy || p.locks?.includes("Audio")}
                                onClick={() => openModal("Audio Mastering")}
                              >
                                Audio Mastering
                              </button>
                              <button
                                disabled={!!busy || p.locks?.includes("Audio")}
                                onClick={() =>
                                  openModal("Comedy Sound Director")
                                }
                              >
                                Comedy Sound Director
                              </button>
                              <button
                                disabled={!!busy || p.locks?.includes("Audio")}
                                onClick={() => openModal("Music Studio")}
                              >
                                Music Studio
                              </button>
                              <button
                                disabled={!!busy || p.locks?.includes("Audio")}
                                onClick={() => openModal("Sound Director")}
                              >
                                Sound Director
                              </button>
                            </>
                          )}
                          {t.tracks?.map((a, i) => (
                            <details key={`${a.key}:${i}`} open>
                              <summary>{a.name}</summary>
                              <label>
                                Frame
                                <input
                                  type="number"
                                  min={0}
                                  value={a.at}
                                  onChange={(e) =>
                                    edit(
                                      (_, __, t) =>
                                        (t.tracks![i].at = Math.max(
                                          0,
                                          Math.floor(+e.target.value),
                                        )),
                                    )
                                  }
                                />
                              </label>
                              <label>
                                Level
                                <input
                                  type="range"
                                  min={0}
                                  max={1}
                                  step={0.01}
                                  value={a.volume}
                                  onChange={(e) =>
                                    edit(
                                      (_, __, t) =>
                                        (t.tracks![i].volume = +e.target.value),
                                    )
                                  }
                                />
                              </label>
                              <button
                                onClick={() =>
                                  edit((_, __, t) => t.tracks!.splice(i, 1))
                                }
                              >
                                Remove track
                              </button>
                              <button
                                disabled={p.locks?.includes("Catalog")}
                                onClick={() =>
                                  edit((_, p) =>
                                    p.assets.push({
                                      id: id(),
                                      name: a.name,
                                      kind: "Sound",
                                      scene: defaults,
                                      sound: { key: a.key, volume: a.volume },
                                    }),
                                  )
                                }
                              >
                                Save sound preset
                              </button>
                            </details>
                          ))}
                        </details>
                        <AssetManager
                          {...{ lib, pi, c, edit, t }}
                          sidebar={catalogSidebar}
                          panel={itemOptions}
                          preview={(v) => (
                            <Frame
                              media={v.media}
                              width={480}
                              s={v.scene}
                              f={
                                v.range
                                  ? Math.floor((v.range[0] + v.range[1]) / 2)
                                  : Math.floor(v.scene.frames * 0.6)
                              }
                            />
                          )}
                          use={(a, global) =>
                            edit(
                              (_, __, t) =>
                                placeAsset(
                                  t,
                                  index,
                                  a,
                                  global,
                                  frame,
                                  t.clips.length,
                                  `Catalog: ${a.name} v${version(a)}`,
                                ),
                              a.kind === "Clip" ? n : frame,
                            )
                          }
                          visit={(u) => {
                            if (desktop && u.pi !== pi) {
                              enter(u.pi, u.ti, u.at);
                              return;
                            }
                            P(u.pi);
                            T(u.ti);
                            jump(u.at);
                            R(null);
                            select("Storyboard");
                          }}
                        />
                      </>
                    )}
                    {tab === "Memory" && <Memory {...{ lib, p, t, c, edit }} />}
                    {tab === "Script" && (
                      <>
                        <button
                          disabled={!!busy || p.locks?.includes("Bible")}
                          onClick={() => openModal("Idea Studio")}
                        >
                          Idea Studio
                        </button>
                        <button
                          disabled={!!busy || p.locks?.includes("Bible")}
                          onClick={() => openModal("Research Studio")}
                        >
                          Research Studio
                        </button>
                        <button
                          disabled={!!busy || p.locks?.includes("Bible")}
                          onClick={() => openModal("Series Studio")}
                        >
                          Series Studio
                        </button>
                        <details className="bible">
                          <summary>Project bible</summary>
                          <textarea
                            aria-label="Project bible"
                            rows={6}
                            placeholder="Audience, style, series ideas…"
                            value={p.bible}
                            disabled={p.locks?.includes("Bible")}
                            onChange={(e) =>
                              edit((_, p) => (p.bible = e.target.value))
                            }
                          />
                        </details>
                        <h4>
                          Timeline script ·{" "}
                          {t.script.trim()
                            ? t.script.trim().split(/\s+/).length
                            : 0}{" "}
                          words
                        </h4>
                        <button
                          disabled={
                            !!busy ||
                            p.locks?.includes("Audio") ||
                            !t.cues?.length
                          }
                          onClick={() => openModal("Voice Generation")}
                        >
                          Voice Generation
                        </button>
                        <button
                          disabled={!!busy || p.locks?.includes("Audio")}
                          onClick={() => openModal("Voice Studio")}
                        >
                          Voice Studio
                        </button>
                        <button
                          disabled={!!busy || p.locks?.includes("Script")}
                          onClick={() => openModal("Story Intelligence")}
                        >
                          Story Intelligence
                        </button>
                        <button
                          disabled={!!busy || p.locks?.includes("Script")}
                          onClick={() => openModal("Script Studio")}
                        >
                          Script Studio
                        </button>
                        <textarea
                          aria-label="Timeline script"
                          placeholder="Write your story here…"
                          rows={10}
                          value={t.script}
                          disabled={p.locks?.includes("Script")}
                          onChange={(e) =>
                            edit((_, __, t) => (t.script = e.target.value))
                          }
                        />
                        <button
                          disabled={
                            !t.script.trim() ||
                            !!busy ||
                            p.locks?.includes("Sequence")
                          }
                          onClick={() =>
                            edit((_, __, t) => {
                              const lines = t.script
                                .split("\n")
                                .filter((x) => x.trim());
                              if (lines.length)
                                t.clips.push(
                                  ...lines.map((line, i) =>
                                    clip({
                                      ...(n
                                        ? s
                                        : {
                                            ...defaults,
                                            prop: "None",
                                            action: "Idle",
                                            setting: "City",
                                            prompt: "",
                                          }),
                                      title: `Beat ${i + 1}`,
                                      script: line,
                                    }),
                                  ),
                                );
                            }, n)
                          }
                        >
                          Append lines as shots
                        </button>
                      </>
                    )}
                    {tab === "History" && (
                      <>
                        <h4>Restore a take</h4>
                        <button
                          disabled={!!busy || !!c.media}
                          onClick={() => openModal("Clip Variations")}
                        >
                          Clip Variations
                        </button>
                        {c.versions.map((v, i) => (
                          <button
                            key={i}
                            className="shot"
                            onClick={() =>
                              edit((_, __, ___, c) =>
                                revise(
                                  c,
                                  {
                                    ...v.scene,
                                    sourceSpan: v.scene.sourceSpan,
                                  },
                                  "Restore",
                                  [v.start, v.end],
                                ),
                              )
                            }
                          >
                            <Frame s={v.scene} f={v.start} />
                            <span>
                              v{i + 1}
                              <small>Before {v.note}</small>
                            </span>
                          </button>
                        ))}
                        <h4>Frame notes</h4>
                        <button
                          disabled={!!busy}
                          onClick={() => openModal("Creative Feedback")}
                        >
                          Creative Feedback
                        </button>
                        {c.feedback?.map((f, i) => (
                          <p key={i}>
                            {f.resolved ? "✓ " : ""}F{f.frame} · {f.target} ·{" "}
                            {f.comment}
                          </p>
                        ))}
                        {c.notes.map((v, i) => (
                          <p key={i}>{v}</p>
                        ))}
                      </>
                    )}
                    {tab === "Quality" && (
                      <>
                        <h4>Creative Critic</h4>
                        <label>
                          Review pass
                          <select
                            aria-label="Review pass"
                            value={mode}
                            onChange={(e) => {
                              playing(false);
                              setPass(e.target.value as Pass);
                            }}
                          >
                            {passes.map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                        <button disabled={!!busy} onClick={toggle}>
                          {play ? "Pause review" : "Play review"}
                        </button>
                        <label>
                          Audience
                          <input
                            aria-label="Audience lens"
                            value={viewer}
                            placeholder={
                              p.profile?.audience || "First-time viewer"
                            }
                            onChange={(e) => audience(e.target.value)}
                          />
                        </label>
                        <p>{criticQuestion(t, frame, mode)}</p>
                        <textarea
                          aria-label="Critic note"
                          maxLength={3000}
                          value={comment}
                          onFocus={() => playing(false)}
                          onChange={(e) => writeComment(e.target.value)}
                        />
                        <button
                          disabled={!!busy || !comment.trim()}
                          onClick={() => {
                            const entry = critique(
                              t,
                              frame,
                              mode,
                              viewer.trim() || p.profile?.audience || "",
                              comment,
                            );
                            if (
                              edit((_, __, t) => {
                                (t.clips[entry.index].feedback ??= []).push(
                                  entry.note,
                                );
                              })
                            )
                              writeComment("");
                          }}
                        >
                          Save critique · F{frame}
                        </button>
                        <h4>Timeline preflight</h4>
                        <button onClick={() => openModal("Quality Inspector")}>
                          Quality Inspector
                        </button>
                        {issues.map((a, i) => (
                          <button
                            className="finding"
                            key={i}
                            onClick={() => jump(a.frame)}
                          >
                            {clock(a.frame)} · {a.message}
                          </button>
                        ))}
                        <p>
                          {issues.length} flags · {n} frames
                        </p>
                        <p>
                          Review poses, captions, cuts and mix at playback
                          speed. Export checks frame count and decoding. Full
                          director QA is available on Lab renders.
                        </p>
                      </>
                    )}
                  </section>
                </aside>
                {!page && (
                  <article>
                    <header>
                      <span className="dot" />{" "}
                      <span className="shot-name" title={s.title}>
                        {s.title}
                      </span>
                      <div className="grow" />
                      <select
                        aria-label="Preview guides"
                        value={layout.guides}
                        onChange={(e) =>
                          update({ guides: e.target.value as Layout["guides"] })
                        }
                      >
                        <option value="Off">Guides</option>
                        <option>Thirds</option>
                        <option>Safe area</option>
                        <option>Both</option>
                      </select>
                      <select
                        aria-label="Preview zoom"
                        value={magnification}
                        onChange={(e) => magnify(+e.target.value)}
                      >
                        {[1, 1.5, 2, 3].map((v) => (
                          <option key={v} value={v}>
                            {v === 1 ? "Fit" : `${v * 100}%`}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Aspect ratio"
                        value={t.ratio}
                        onChange={(e) =>
                          edit(
                            (_, __, t) =>
                              (t.ratio = e.target.value as Timeline["ratio"]),
                          )
                        }
                      >
                        {Object.keys(sizes).map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                      <button
                        title="Universal Framing"
                        disabled={
                          !!busy ||
                          p.locks?.includes("Sequence") ||
                          p.locks?.includes("Format")
                        }
                        onClick={() => openModal("Universal Framing")}
                      >
                        Adapt
                      </button>
                      <button
                        title="Focus mode (F)"
                        aria-pressed={focus}
                        onClick={fullscreen}
                      >
                        {focus ? <Minimize2 /> : <Maximize2 />}
                      </button>
                    </header>
                    <Stage
                      ratio={t.ratio}
                      zoom={magnification}
                      guides={layout.guides}
                    >
                      {mode === "Audio only" ? (
                        <div
                          aria-label="Audio-only review"
                          style={{
                            position: "absolute",
                            inset: 0,
                            background: "#090b12",
                            display: "grid",
                            placeItems: "center",
                          }}
                        >
                          Audio only · {clock(frame)}
                        </div>
                      ) : proxy.src ? (
                        <img
                          src={proxy.src}
                          alt={`Proxy frame ${frame}`}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "contain",
                          }}
                        />
                      ) : (
                        <>
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              ...(c.keys?.length ? styleAt(c.keys, local) : {}),
                              filter: c.grade
                                ? "url(#primary-grade)"
                                : undefined,
                            }}
                          >
                            <GradeFilter grade={c.grade} name="primary-grade" />
                            {c.media ? (
                              <Movie
                                key={c.media.key}
                                media={c.media}
                                frame={local}
                                ratio={t.ratio}
                                play={play && !c.timeMap}
                              />
                            ) : (
                              <Live
                                clipId={c.id}
                                scene={s}
                                frame={local}
                                ratio={t.ratio}
                                playing={play}
                                commit={change}
                                locked={(which) => {
                                  const group =
                                    which === "Actor" ? "Performance" : "Prop";
                                  return (
                                    c.locks.includes(group) ||
                                    !!p.locks?.includes(group)
                                  );
                                }}
                              >
                                {(scene) => (
                                  <Frame
                                    backend={prefs.renderer}
                                    cut={{
                                      clips: cs,
                                      index,
                                      output: outputFrame,
                                    }}
                                    s={
                                      t.captions
                                        ? { ...scene, caption: false }
                                        : scene
                                    }
                                    f={local}
                                    ratio={t.ratio}
                                    width={t.ratio === "9:16" ? 540 : 1120}
                                  />
                                )}
                              </Live>
                            )}
                          </div>
                          {layers(t.video, frame).map(
                            ({
                              i,
                              shot,
                              local,
                              opacity,
                              composite: settings,
                            }) => (
                              <div
                                key={i}
                                data-lane={i + 2}
                                style={{
                                  position: "absolute",
                                  inset: 0,
                                  pointerEvents: "none",
                                  ...styleAt(shot.keys, local, opacity),
                                  filter: shot.grade
                                    ? `url(#lane-grade-${i})`
                                    : undefined,
                                  ...maskAt(
                                    settings,
                                    shot,
                                    local,
                                    sizes[t.ratio][0],
                                    sizes[t.ratio][1],
                                  ).style,
                                }}
                              >
                                <GradeFilter
                                  grade={shot.grade}
                                  name={`lane-grade-${i}`}
                                />
                                {shot.media ? (
                                  <Movie
                                    key={shot.media.key}
                                    media={shot.media}
                                    frame={local}
                                    ratio={t.ratio}
                                    play={play && !shot.timeMap}
                                  />
                                ) : (
                                  <Frame
                                    s={shot.scene}
                                    f={local}
                                    ratio={t.ratio}
                                    width={t.ratio === "9:16" ? 540 : 1120}
                                  />
                                )}
                              </div>
                            ),
                          )}
                          {t.graphics?.length ? (
                            <GraphicsLayer
                              items={t.graphics}
                              frame={frame}
                              ratio={t.ratio}
                            />
                          ) : null}
                          {t.captions && (
                            <CaptionLayer
                              data={t.captions}
                              frame={frame}
                              ratio={t.ratio}
                            />
                          )}
                        </>
                      )}
                    </Stage>
                    <header>
                      <button
                        title="Go to frame (G)"
                        onClick={() => openModal("Go to frame")}
                      >
                        <code>
                          {clock(frame)} <small>/ {clock(n)}</small>
                        </code>
                      </button>
                      <div className="grow" />
                      <button title="Start" onClick={() => jump(0)}>
                        <SkipBack />
                      </button>
                      <button
                        title="Back one frame"
                        onClick={() => jump(frame - 1)}
                      >
                        <ChevronLeft />
                      </button>
                      <button
                        className="accent"
                        title="Play / pause"
                        onClick={toggle}
                      >
                        {play ? <Pause /> : <Play />}
                      </button>
                      <button
                        title="Advance one frame"
                        onClick={() => jump(Math.min(n - 1, frame + 1))}
                      >
                        <ChevronRight />
                      </button>
                      <div className="grow" />
                      <button
                        title="Mute preview"
                        disabled={mode !== "Normal"}
                        onClick={() => M(!mute)}
                      >
                        {silent ? <VolumeX /> : <Volume2 />}
                      </button>
                    </header>
                  </article>
                )}
                <aside className="right" inert={!page && !visible.inspector}>
                  {tab === "Catalog" && <div ref={attachCatalog} className="catalog-panel" />}
                  {tab === "Storyboard" && n > 0 && itemMode ? (
                  <ItemPanel {...itemOptions} key={c.id} item={c}
                    context={`Clip ${index+1} · ${t.ratio}`} close={()=>inspectItem(false)}
                    preview={<Frame media={c.media} s={s} f={Math.floor((c.start+c.end)/2)} ratio={t.ratio} width={480}/>}
                    previous={v=><Frame media={c.media} s={v.scene} f={v.start} ratio={t.ratio} width={360}/>}
                    update={fn=>edit((_,__,___,target)=>fn(target),offset)}
                  >
                    <ItemAudio
                      project={p}
                      clip={c}
                      timeline={t}
                      start={offset}
                      disabled={!!busy || p.locks?.includes("Audio") || c.locks.includes("Audio")}
                      save={list => edit((_, __, ___, target) => setClipAudio(target, list))}
                      sync={motion => edit((_, __, ___, target) => revise(target, motion, "Sync dialogue"))}
                      voice={v => edit((_, pr) => {pr.narratorVoice = v})}
                    />
                  </ItemPanel>) : <>
                  {!page && visible.inspector && workspace.handle("right")}
                  <header>
                    {!page && (
                      <button
                        className={!agent ? "active" : ""}
                        onClick={() => A(false)}
                      >
                        <SlidersHorizontal />
                        Inspector
                      </button>
                    )}
                    {page ? (
                      <strong>
                        <Sparkles /> Video Agent
                      </strong>
                    ) : (
                      <button
                        className={agent ? "active" : ""}
                        onClick={() => A(true)}
                      >
                        <Sparkles />
                        Video Agent
                      </button>
                    )}
                  </header>
                  {agent ? (
                    <section>
                      <h4>
                        {prefs.adapter} · {prefs.mode}
                      </h4>
                      {prefs.mode === "Manual" && (
                        <button onClick={() => D("Settings")}>
                          Enable Video Agent in Settings
                        </button>
                      )}
                      {p.chat.length > 0 && (
                        <details>
                          <summary>Recent conversation</summary>
                          {p.chat.slice(-8).map((x, i) => (
                            <p key={i}>{x}</p>
                          ))}
                        </details>
                      )}
                      {!!n && (
                        <button onClick={() => select("Memory")}>
                          Memory · {p.locks?.length ?? 0} project locks
                        </button>
                      )}
                      <p>
                        {tab === "Script" || tab === "Catalog"
                          ? `${tab} · ${t.name}`
                          : n
                            ? `Selected · ${s.title} / F${local}`
                            : "Empty storyboard"}
                      </p>
                      {tab === "Catalog" && (
                        <button
                          disabled={!t.script.trim() || !!busy}
                          onClick={() =>
                            Q(
                              "Create the complete visible cast for this timeline script as modular characters. Show character sheets for approval.",
                            )
                          }
                        >
                          Prepare cast from script
                        </button>
                      )}
                      <textarea
                        rows={5}
                        placeholder={
                          tab === "Script"
                            ? "Ask for a hook, a rewrite or a complete script…"
                            : tab === "Catalog"
                              ? "Describe a character, prop or environment to save…"
                              : "Describe a character, a revision or the next scene…"
                        }
                        disabled={!!activeAgent.current}
                        aria-label="Video Agent request"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            ask();
                          }
                        }}
                        value={prompt}
                        onChange={(e) => Q(e.target.value)}
                      />
                      <div className="row">
                        {!!n && tab !== "Script" && tab !== "Catalog" && (
                          <>
                            <button
                              onClick={() => {
                                edit((_, __, ___, c) =>
                                  c.notes.push(`F${local} · ${prompt}`),
                                );
                                Q("");
                              }}
                              disabled={!prompt || !!busy}
                            >
                              Save note
                            </button>
                            <button
                              disabled={
                                !!busy ||
                                !prompt.trim() ||
                                prefs.mode === "Manual" ||
                                !!t.plan
                              }
                              title="Break a goal into ordered tasks"
                              onClick={() => ask("plan")}
                            >
                              Plan
                            </button>
                          </>
                        )}
                        <button
                          className="accent"
                          onClick={() => ask()}
                          disabled={
                            !!busy || !prompt.trim() || prefs.mode === "Manual"
                          }
                        >
                          Send <ArrowUp />
                        </button>
                      </div>
                      {!!n && tab !== "Script" && tab !== "Catalog" && (
                        <>
                          <button
                            disabled={
                              !!busy ||
                              prefs.mode === "Manual" ||
                              cs.every((c) => !!c.media) ||
                              cs.filter((c) => !c.media).length > 100
                            }
                            title="Re-stage animated shots using your brief and existing script. Keep timing and audio."
                            onClick={() => ask("direct")}
                          >
                            <Sparkles />
                            Direct all shot visuals
                          </button>
                          {t.plan && (
                            <>
                              <h4>
                                Plan · {t.plan.results.length}/
                                {t.plan.tasks.length}
                              </h4>
                              <p>{t.plan.goal}</p>
                              <progress
                                aria-label="Completed plan tasks"
                                max={t.plan.tasks.length}
                                value={t.plan.results.length}
                                style={{ width: "100%" }}
                              />
                              <ol className="task-list">
                                {t.plan.tasks.map((task, i) => (
                                  <li
                                    key={i}
                                    className={
                                      i < t.plan!.results.length ? "done" : ""
                                    }
                                  >
                                    <strong>{task.action}</strong> ·{" "}
                                    {task.instruction}
                                    <small>{t.plan!.results[i]}</small>
                                  </li>
                                ))}
                              </ol>
                              {t.plan.results.length < t.plan.tasks.length &&
                                (t.plan.anchor === c.id ? (
                                  <button
                                    className="accent"
                                    disabled={
                                      !!busy ||
                                      !!draft ||
                                      prefs.mode === "Manual"
                                    }
                                    onClick={() => ask("step")}
                                  >
                                    {prefs.mode === "Autonomous"
                                      ? "Resume plan"
                                      : "Run next step"}
                                  </button>
                                ) : (
                                  <button
                                    disabled={!!busy}
                                    onClick={() => {
                                      const i = cs.findIndex(
                                        (a) => a.id === t.plan!.anchor,
                                      );
                                      if (i >= 0) choose(i);
                                      else
                                        S(
                                          "Anchor shot was removed. Clear the plan and replan.",
                                        );
                                    }}
                                  >
                                    Select plan shot
                                  </button>
                                ))}
                              <button
                                disabled={!!busy}
                                onClick={() =>
                                  edit((_, __, t) => {
                                    delete t.plan;
                                  })
                                }
                              >
                                Clear plan
                              </button>
                            </>
                          )}
                        </>
                      )}
                      {activeAgent.current && (
                        <GenerationStatus
                          editor
                          progress={output}
                          cancel={stopAgent}
                          mode={prefs.mode}
                        />
                      )}
                      <small role="status">
                        {draft ? `Proposal ready · ${draft.summary}` : ""}
                      </small>
                      {draft && (
                        <>
                          <p>{draft.data.message}</p>
                          {draft.data.assets?.map((a, i) =>
                            a.kind === "Character" && a.look.puppet ? (
                              <CastSheet
                                key={i}
                                scene={{ ...defaults, ...a.look }}
                              />
                            ) : null,
                          )}
                          <details>
                            <summary>Show edit data</summary>
                            <pre>
                              {JSON.stringify(
                                { ...draft.data, message: undefined },
                                null,
                                2,
                              )}
                            </pre>
                          </details>
                          <button
                            className="accent"
                            onClick={() => accept(draft)}
                          >
                            Apply proposal
                          </button>
                          <button onClick={() => R(null)}>Discard</button>
                        </>
                      )}
                    </section>
                  ) : (
                    <section key={c.id}>
                      {s.puppet && (
                        <Performance scene={s} frame={local} change={change} />
                      )}
                      <PairControls
                        scene={s}
                        assets={p.assets}
                        change={change}
                      />
                      <button
                        disabled={!!busy}
                        onClick={() => openModal("Component Locks")}
                      >
                        Component Locks
                      </button>
                      {(Object.keys(groups) as Group[]).map((g) => {
                        if (
                          c.media &&
                          g !== "Timing" &&
                          g !== "Audio" &&
                          g !== "Story"
                        )
                          return null;
                        const inherited = p.locks?.includes(g);
                        const locked = c.locks.includes(g) || inherited;
                        return (
                          <details
                            key={g}
                            open={["Story", "Timing", "Character"].includes(g)}
                          >
                            <summary>
                              {g}
                              <button
                                disabled={inherited}
                                title={
                                  inherited
                                    ? "Unlock in Memory"
                                    : locked
                                      ? "Unlock"
                                      : "Lock"
                                }
                                onClick={(e) => {
                                  e.preventDefault();
                                  edit((_, __, ___, c) => {
                                    c.locks = locked
                                      ? c.locks.filter((k) => k !== g)
                                      : [...c.locks, g];
                                  });
                                }}
                              >
                                {locked ? <Lock /> : <Unlock />}
                              </button>
                            </summary>
                            <fieldset disabled={locked}>
                              {g === "Timing" && !c.media && (
                                <button
                                  disabled={!!busy}
                                  onClick={() =>
                                    openModal("Seamless Continuation")
                                  }
                                >
                                  Seamless Continuation
                                </button>
                              )}
                              {g === "Timing" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Precision Timing")}
                                >
                                  Precision Timing
                                </button>
                              )}
                              {g === "Camera" && !c.media && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Continuous Cinema")}
                                >
                                  Continuous Cinema
                                </button>
                              )}
                              {g === "Environment" && !c.media && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("World Continuity")}
                                >
                                  World Continuity
                                </button>
                              )}
                              {g === "Environment" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("World Builder")}
                                >
                                  World Builder
                                </button>
                              )}
                              {studios
                                .filter((x) => x.group === g && !c.media)
                                .map((x) => (
                                  <button
                                    key={x.name}
                                    disabled={!!busy}
                                    onClick={() => openModal(x.name)}
                                  >
                                    {x.name}
                                  </button>
                                ))}
                              {g === "Performance" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() =>
                                    openModal("Speech Intelligence")
                                  }
                                >
                                  Speech Intelligence
                                </button>
                              )}
                              {g === "Performance" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Acting Studio")}
                                >
                                  Acting Studio
                                </button>
                              )}
                              {g === "Performance" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Motion Studio")}
                                >
                                  Motion Studio
                                </button>
                              )}
                              {g === "Performance" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Expression Studio")}
                                >
                                  Expression Studio
                                </button>
                              )}
                              {g === "Performance" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Rig Studio")}
                                >
                                  Rig Studio
                                </button>
                              )}
                              {g === "Character" && !s.puppet && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Wardrobe Studio")}
                                >
                                  Wardrobe Studio
                                </button>
                              )}
                              {g === "Character" && (
                                <button
                                  disabled={!!busy}
                                  onClick={() => openModal("Character Studio")}
                                >
                                  Character Studio
                                </button>
                              )}
                              {groups[g]
                                .filter(
                                  (k) =>
                                    k !== "sourceSpan" &&
                                    !Object.hasOwn(anatomy, k) &&
                                    !Object.hasOwn(cues, k) &&
                                    !Object.hasOwn(rig, k) &&
                                    !Object.hasOwn(expression, k) &&
                                    !Object.hasOwn(motion, k) &&
                                    !Object.hasOwn(behavior, k) &&
                                    !k.startsWith("flight") &&
                                    !customFields.has(k),
                                )
                                .filter(
                                  (k) =>
                                    !c.media || k === "volume" || k === "title",
                                )
                                .map(field)}
                              {g === "Timing" &&
                                (["start", "end"] as const).map((k) => (
                                  <label key={k + c[k]}>
                                    {k === "start" ? "Trim in" : "Out excl."}
                                    <input
                                      type="number"
                                      defaultValue={c[k]}
                                      onBlur={(e) => {
                                        const v = +e.target.value;
                                        if (v !== c[k])
                                          edit(
                                            (_, __, ___, c) =>
                                              revise(
                                                c,
                                                {},
                                                "Trim",
                                                k === "start"
                                                  ? [v, c.end]
                                                  : [c.start, v],
                                              ),
                                            offset,
                                          );
                                      }}
                                    />
                                  </label>
                                ))}
                            </fieldset>
                          </details>
                        );
                      })}
                    </section>
                  )}
                  </>}
                </aside>
              </main>
              {timelineView && (
                <footer className={visible.compact ? "compact" : ""}>
                  {!visible.compact && workspace.handle("bottom")}
                  <header>
                    <select
                      aria-label="Timeline"
                      value={ti}
                      onChange={(e) => {
                        T(+e.target.value);
                        jump(0);
                      }}
                    >
                      {p.timelines.map((v, i) => (
                        <option key={i} value={i}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    <button
                      title="New timeline"
                      disabled={p.locks?.includes("Sequence")}
                      onClick={() => D("Timeline")}
                    >
                      <Plus />
                    </button>
                    <button
                      title="Sequence Manager"
                      disabled={!!busy}
                      onClick={() => openModal("Sequence Manager")}
                    >
                      Sequences
                    </button>
                    <button
                      title="Timeline Pro"
                      disabled={!!busy}
                      onClick={() => openModal("Timeline Pro")}
                    >
                      V{1 + (t.video?.length ?? 0)} · A{t.tracks?.length ?? 0}
                    </button>
                    <button
                      title="Precision Editing"
                      disabled={!!busy}
                      onClick={() => openModal("Precision Editing")}
                    >
                      Trim
                    </button>
                    <button
                      title="Keyframe Studio"
                      disabled={
                        !!busy ||
                        c.locks.includes("Camera") ||
                        p.locks?.includes("Camera")
                      }
                      onClick={() => openModal("Keyframe Studio")}
                    >
                      Keys
                    </button>
                    <button
                      disabled={
                        !!busy ||
                        c.locks.includes("Timing") ||
                        p.locks?.includes("Timing")
                      }
                      title="Speed Studio"
                      onClick={() => openModal("Speed Studio")}
                    >
                      Speed
                    </button>
                    <i />
                    <button
                      title="Move left"
                      disabled={!index}
                      onClick={() => move(index, index - 1)}
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      title="Move right"
                      disabled={index === cs.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ChevronRight />
                    </button>
                    <button title="Split at playhead" onClick={cut}>
                      <Scissors />
                      Split
                    </button>
                    <button title="Duplicate" onClick={duplicate}>
                      <Copy />
                    </button>
                    <button
                      title="Remove"
                      disabled={!!deletionBlock}
                      onClick={deleteSelected}
                    >
                      <Trash2 />
                    </button>
                    <div className="grow" />
                    <small>
                      {cs.length} shots · {n} frames · 30 FPS
                    </small>
                    <button
                      title="Zoom out timeline"
                      disabled={layout.zoom === 1}
                      onClick={() => scaleTimeline(0.5)}
                    >
                      <ZoomOut />
                    </button>
                    <button
                      title="Fit timeline"
                      onClick={() => update({ zoom: 1 })}
                    >
                      {layout.zoom === 1 ? "Fit" : `${layout.zoom}×`}
                    </button>
                    <button
                      title="Zoom in timeline"
                      disabled={layout.zoom === 32}
                      onClick={() => scaleTimeline(2)}
                    >
                      <ZoomIn />
                    </button>
                    <button
                      title="Toggle compact timeline"
                      onClick={() => toggleDock("compact")}
                    >
                      {visible.compact ? <ChevronsUp /> : <ChevronsDown />}
                    </button>
                  </header>
                  <TimelineView frame={frame} n={n} zoom={layout.zoom}>
                    <input
                      aria-label="Playhead"
                      type="range"
                      min={0}
                      max={n - 1}
                      value={frame}
                      onChange={(e) => {
                        proxy.seeking();
                        jump(+e.target.value);
                      }}
                    />
                    <div className="strip">
                      {!!visibleShots.before && (
                        <button
                          style={{
                            width: `${(100 * visibleShots.before) / n}%`,
                          }}
                          onClick={() => choose(visibleShots.first - 1)}
                        >
                          Earlier · {visibleShots.first}
                        </button>
                      )}
                      {visibleShots.items.map(({ a, i }) => (
                        <button
                          draggable
                          onDragStart={() => (drag.current = i)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => move(drag.current, i)}
                          key={a.id}
                          style={{ width: `${(100 * length(a)) / n}%` }}
                          className={index === i ? "chosen" : ""}
                          onClick={() => choose(i)}
                        >
                          <Frame media={a.media} s={a.scene} f={a.start} />
                          <span>
                            {a.scene.title}
                            <small>{(length(a) / 30).toFixed(2)}s</small>
                          </span>
                        </button>
                      ))}
                      {!!visibleShots.after && (
                        <button
                          style={{
                            width: `${(100 * visibleShots.after) / n}%`,
                          }}
                          onClick={() => choose(visibleShots.last + 1)}
                        >
                          Later · {cs.length - visibleShots.last - 1}
                        </button>
                      )}
                    </div>
                    <div className="strip audio">
                      {!!visibleShots.before && (
                        <button
                          style={{
                            width: `${(100 * visibleShots.before) / n}%`,
                          }}
                          onClick={() => choose(visibleShots.first - 1)}
                        >
                          Earlier
                        </button>
                      )}
                      {visibleShots.items.map(({ a, i }) => (
                        <button
                          key={a.id}
                          style={{ width: `${(100 * length(a)) / n}%` }}
                          onClick={() => choose(i)}
                        >
                          <Volume2 />
                          {a.media
                            ? "Source"
                            : a.scene.backdrop &&
                                a.scene.backdrop !== "Standard"
                              ? a.scene.backdrop
                              : a.scene.setting}{" "}
                          · {Math.round(a.scene.volume * 100)}%
                        </button>
                      ))}
                      {!!visibleShots.after && (
                        <button
                          style={{
                            width: `${(100 * visibleShots.after) / n}%`,
                          }}
                          onClick={() => choose(visibleShots.last + 1)}
                        >
                          Later
                        </button>
                      )}
                    </div>
                    <b style={{ left: `${(frame / n) * 100}%` }} />
                  </TimelineView>
                </footer>
              )}
            </>
          )}
        </>
      )}
      {(status || busy) &&
        !(home && activeAgent.current && busy && !creating.current) && (
          <div className="notice" role="status">
            {busy || status}
            {activeAgent.current && !creating.current ? (
              <button onClick={stopAgent}>Cancel</button>
            ) : busy.startsWith("Rendering") ? (
              <button onClick={() => cancel.current.abort()}>Cancel</button>
            ) : (
              !busy && (
                <button onClick={() => S("")}>
                  <X />
                </button>
              )
            )}
          </div>
        )}
      {modal && (
        <Modal key={modal} title={modal} close={() => D("")}>
          {modal === "Worlds" ? (
            <WorldPicker
              timeline={t}
              frame={frame}
              locked={!!p.locks?.some((k) => k === "Environment" || k === "Sequence")}
              audioLocked={!!p.locks?.includes("Audio")}
              save={(visits, tracks) => {
                if (current.current !== lib) return false;
                return edit((_, __, tl) => {
                  tl.worldVisits = visits;
                  if (tracks.length) (tl.tracks ??= []).push(...tracks);
                });
              }}
            />
          ) : modal === "Review MCP character" && characterProposal ? (
            <div data-human-only>
              <h3>{characterProposal.scene.actor}</h3>
              {characterProposal.scene.puppet ? (
                <CastSheet scene={characterProposal.scene} />
              ) : (
                <Frame s={characterProposal.scene} f={0} width={400} />
              )}
              <button
                className="accent"
                disabled={characterProposal.base !== lib}
                onClick={() => {
                  const { scene, asset } = characterProposal;
                  if (
                    edit((_, p) => {
                      if (asset === undefined)
                        p.assets.push({
                          id: id(),
                          name: scene.actor,
                          kind: "Character",
                          scene,
                        });
                      else {
                        publish(
                          p.assets[asset],
                          { scene },
                          "MCP character revision",
                        );
                        p.assets[asset].name = scene.actor;
                      }
                    })
                  ) {
                    D("");
                    offerCharacter(undefined);
                  }
                }}
              >
                Approve character
              </button>
              <button
                onClick={() => {
                  D("");
                  offerCharacter(undefined);
                }}
              >
                Discard
              </button>
            </div>
          ) : modal === "Video Agent · Next clip" ? (
            <NextClip
              key={liveTarget.current}
              timeline={t}
              assets={p.assets}
              brief={p.bible}
              creator={effective(lib.creator, p.profile)}
              prefs={prefs}
              enable={() => settings({ ...prefs, mode: "Assisted" })}
              append={(shot, request) => {
                if (current.current !== lib) return false;
                if (
                  !edit((_, project, tl) => {
                    tl.clips.push(shot);
                    project.chat.push(
                      request,
                      `Added ${shot.scene.title} to ${tl.name}.`,
                    );
                  }, n)
                )
                  return false;
                R(null);
                D("");
                return true;
              }}
            />
          ) : modal === "Seamless Continuation" ? (
            <ExtendStudio
              timeline={t}
              index={index}
              apply={(extra) => {
                if (
                  edit(
                    (_, __, t) => extend(t, index, extra),
                    offset + length(c),
                  )
                )
                  D("");
              }}
            />
          ) : modal === "Comedy Sound Director" ? (
            <ComedyStudio
              t={t}
              frame={frame}
              save={(events) => {
                if (edit((_, __, t) => (t.comedy = events))) D("");
              }}
            />
          ) : modal === "Color Studio" ? (
            <ColorStudio
              t={t}
              index={index}
              frame={local}
              save={(g) => {
                if (edit((_, __, ___, c) => (c.grade = g))) D("");
              }}
            />
          ) : modal === "Caption Studio" ? (
            <CaptionStudio
              t={t}
              frame={frame}
              save={(data) => {
                if (edit((_, __, t) => (t.captions = data))) D("");
              }}
            />
          ) : modal === "Graphics Studio" ? (
            <GraphicsStudio
              t={t}
              templates={p.templates ?? []}
              frame={frame}
              save={(items, templates) => {
                if (
                  edit((_, p, t) => {
                    t.graphics = items;
                    if (templates.length) p.templates = templates;
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Speed Studio" ? (
            <SpeedStudio
              c={c}
              at={outputFrame}
              preview={(f) =>
                c.media ? (
                  <Movie
                    media={c.media}
                    frame={f}
                    ratio={t.ratio}
                    play={false}
                  />
                ) : (
                  <Frame
                    s={s}
                    f={f}
                    ratio={t.ratio}
                    width={t.ratio === "9:16" ? 110 : 300}
                  />
                )
              }
              save={(map) => {
                if (edit((_, __, ___, c) => (c.timeMap = map))) D("");
              }}
            />
          ) : modal === "Keyframe Studio" ? (
            <KeyframeStudio
              clip={c}
              local={local}
              ratio={sizes[t.ratio].join("/")}
              preview={(at) =>
                c.media ? (
                  <Movie
                    media={c.media}
                    frame={at}
                    play={false}
                    ratio={t.ratio}
                  />
                ) : (
                  <Frame s={s} f={at} ratio={t.ratio} width={480} />
                )
              }
              save={(keys) => {
                if (edit((_, __, ___, c) => (c.keys = keys))) D("");
              }}
            />
          ) : modal === "Quality Inspector" ? (
            <QualityInspector
              t={t}
              saveHistory={(history) => {
                if (
                  edit((_, __, timeline) => (timeline.qualityHistory = history))
                )
                  D("");
              }}
              apply={(candidate) =>
                edit((_, __, timeline) => {
                  if (timeline.clips[candidate.index].id !== candidate.clip.id)
                    throw Error("Shot changed");
                  timeline.clips[candidate.index] = candidate.clip;
                }, candidate.frame)
              }
              go={(f) => {
                D("");
                jump(f);
              }}
            />
          ) : modal === "AI Editor" ? (
            <AIEditor
              t={t}
              prefs={prefs}
              save={(cut) => {
                if (
                  edit((_, p) => {
                    if (
                      p.locks?.some(
                        (k) =>
                          k === "Timing" || k === "Sequence" || k === "Audio",
                      )
                    )
                      throw Error("Unlock timing, sequence and audio first");
                    p.timelines.push(cut);
                  }, 0)
                ) {
                  T(p.timelines.length);
                  D("");
                }
              }}
            />
          ) : modal === "Sequence Manager" ? (
            <SequenceManager p={p} ti={ti} index={index} run={sequence} />
          ) : modal === "Precision Editing" ? (
            <PrecisionEditor
              t={t}
              index={index}
              frame={frame}
              save={(clips, at) => {
                if (edit((_, __, t) => (t.clips = clips), at)) D("");
              }}
            />
          ) : modal === "Timeline Pro" || modal === "Compositing Studio" ? (
            <TimelinePro
              t={t}
              frame={frame}
              index={index}
              save={(video, tracks) => {
                if (
                  edit((_, __, t) => {
                    if (video.length || t.video) t.video = video;
                    if (tracks.length || t.tracks) t.tracks = tracks;
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Audio Timeline" ? (
            <AudioTimeline
              project={p}
              voice={v => edit((_,pr) => {pr.narratorVoice = v})}
              t={t}
              frame={frame}
              save={(tracks) => {
                if (edit((_, __, t) => (t.tracks = tracks))) D("");
              }}
            />
          ) : modal === "Audio Mastering" ? (
            <MasterStudio
              t={t}
              save={(tracks, master) => {
                if (
                  edit((_, __, t) => {
                    t.tracks = tracks;
                    t.master = master;
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Music Studio" ? (
            <MusicStudio
              p={p}
              t={t}
              frame={frame}
              save={(songs, track) => {
                if (
                  edit((_, p, t) => {
                    p.music = songs;
                    if (track) (t.tracks ??= []).push(track);
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Sound Director" ? (
            <SoundDirector
              timeline={t}
              saveSpatial={(tracks) => {
                if (
                  edit((_, __, tl) => {
                    tl.tracks = [
                      ...(tl.tracks ?? []).filter(
                        (a) => !tracks.some((b) => b.name === a.name),
                      ),
                      ...tracks,
                    ];
                  })
                )
                  D("");
              }}
              python={prefs.python}
              save={(track, director) => {
                if (
                  edit((_, __, t) => {
                    t.director = director;
                    if (track)
                      t.tracks = [
                        ...(t.tracks ?? []).filter((a) => !a.foley),
                        track,
                      ];
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Voice Generation" && t.cues?.length ? (
            <SpeechStudio
              voices={p.voices ?? []}
              cues={t.cues}
              save={(track) => {
                if (edit((_, __, t) => (t.tracks ??= []).push(track))) D("");
              }}
            />
          ) : modal === "Voice Studio" ? (
            <VoiceStudio
              project={p}
              timeline={t}
              save={(voices, cues) => {
                if (
                  edit((_, p, t) => {
                    p.voices = voices;
                    t.cues = cues;
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Plugin System" ? (
            <PluginStudio
              commit={(fn) => {
                const ok = edit((_, p, t, c) => fn(p, t, c));
                if (ok) D("");
                return ok;
              }}
            />
          ) : modal === "HyperFrames Integration" ? (
            <HyperStudio
              t={t}
              save={(items) => {
                if (edit((_, __, t) => (t.graphics = items))) D("");
              }}
            />
          ) : modal === "ComfyUI Integration" ? (
            <ComfyStudio
              ingest={(file) => {
                D("");
                void ingest(file);
              }}
            />
          ) : modal === "Blender Integration" ? (
            <BlenderStudio
              c={c}
              ratio={t.ratio}
              apply={(patch) => {
                if (edit((_, __, ___, c) => revise(c, patch, "Blender camera")))
                  D("");
              }}
              importVideo={(file) => {
                D("");
                void ingest(file);
              }}
            />
          ) : modal === "Production Automation" ? (
            <Production
              assets={p.assets}
              t={t}
              save={async (next, deliver) => {
                if (current.current !== lib)
                  throw Error("Project changed. Restart production.");
                if (!edit((_, p) => p.timelines.push(next), 0))
                  throw Error("Could not save production. Check locks.");
                T(p.timelines.length);
                D("");
                if (deliver) {
                  try {
                    await enqueue(queue, {
                      timeline: next,
                      slot: pi,
                      backend: prefs.renderer,
                      stamp: new Date().toISOString(),
                    });
                    D("Export");
                  } catch (e) {
                    S(String(e));
                  }
                }
              }}
            />
          ) : modal === "Batch Production" ? (
            <BatchStudio
              project={p}
              ti={ti}
              save={(result) => {
                if (
                  edit((_, target) => {
                    target.timelines = result.timelines;
                    target.planning = result.planning;
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Component Locks" ? (
            <ComponentLocks
              project={p}
              timeline={t}
              index={index}
              save={(locks) => {
                if (
                  edit((_, __, t) =>
                    t.clips.forEach((c, i) => (c.locks = locks[i])),
                  )
                )
                  D("");
              }}
            />
          ) : modal === "Creative Feedback" ? (
            <FeedbackStudio
              clip={c}
              at={local}
              ratio={t.ratio}
              save={(list, revision) => {
                if (
                  edit(
                    (_, __, ___, c) => (c.feedback = list),
                    revision ? offset + revision.frame - c.start : frame,
                  )
                ) {
                  D("");
                  if (revision) {
                    Q((old) =>
                      [old, revisionRequest(revision)]
                        .filter(Boolean)
                        .join("\n"),
                    );
                    if (!visible.inspector) toggleDock("inspector");
                    A(true);
                  }
                }
              }}
            />
          ) : modal === "Clip Variations" ? (
            <Variations
              clip={c}
              locks={p.locks ?? []}
              render={(scene, at) => (
                <Frame s={scene} f={at} width={420} ratio={t.ratio} />
              )}
              save={(takes, chosen) => {
                if (
                  edit((_, __, ___, c) => {
                    c.takes = takes;
                    if (chosen) applyTake(c, chosen);
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Precision Timing" ? (
            <PrecisionTiming
              timeline={t}
              index={index}
              apply={(frames) => {
                if (edit((_, __, t) => resizeShot(t, index, frames), offset))
                  D("");
              }}
            />
          ) : modal === "Clip Generator" ? (
            <ClipGenerator
              timeline={t}
              assets={p.assets}
              insert={(shot) => {
                if (
                  edit(
                    (_, __, t) => t.clips.splice(index + 1, 0, shot),
                    n ? offset + length(c) : 0,
                  )
                )
                  D("");
              }}
            />
          ) : modal === "Animatic Studio" && t.board?.length ? (
            <AnimaticStudio
              timeline={t}
              locked={!!p.locks?.includes("Audio")}
              save={(next, convert) => {
                if (
                  edit(
                    (_, p, t) => {
                      t.board = structuredClone(next.board);
                      if (convert) p.timelines.push(next);
                    },
                    convert ? 0 : frame,
                  )
                ) {
                  if (convert) T(p.timelines.length);
                  D("");
                }
              }}
            />
          ) : modal === "Storyboard Studio" ? (
            <BoardStudio
              prefs={desktop && prefs.mode !== "Manual" ? prefs : undefined}
              assets={p.assets}
              timeline={t}
              save={(board) => {
                if (edit((_, __, t) => (t.board = board))) D("");
              }}
            />
          ) : modal === "Story Intelligence" ? (
            <StoryStudio
              timeline={t}
              save={(draft) => {
                if (edit((_, __, t) => commitDraft(t, draft))) D("");
              }}
            />
          ) : modal === "Script Studio" ? (
            <ScriptStudio
              timeline={t}
              language={p.profile?.language ?? lib.creator?.language ?? ""}
              save={(draft) => {
                if (edit((_, __, t) => commitDraft(t, draft))) D("");
              }}
            />
          ) : modal === "Series Studio" ? (
            <SeriesStudio
              project={p}
              save={(seriesPlan, link) => {
                if (
                  edit(
                    (_, p, t) => {
                      if (link) launchEpisode(p, t, seriesPlan, ...link);
                      else
                        p.planning = { ideas: [], ...p.planning, seriesPlan };
                    },
                    link ? 0 : frame,
                  )
                ) {
                  if (link) T(p.timelines.length);
                  D("");
                }
              }}
            />
          ) : modal === "Research Studio" ? (
            <ResearchStudio
              initial={p.planning?.research}
              script={t.script}
              save={(research) => {
                if (
                  edit(
                    (_, p) =>
                      (p.planning = { ideas: [], ...p.planning, research }),
                  )
                )
                  D("");
              }}
            />
          ) : modal === "Idea Studio" ? (
            <IdeaStudio
              project={p}
              save={(plan) => {
                if (edit((_, p) => (p.planning = plan))) D("");
              }}
            />
          ) : modal === "Universal Framing" ? (
            <ReframeStudio
              timeline={t}
              index={index}
              locked={!!p.locks?.includes("Camera")}
              apply={(copy) => {
                if (edit((_, p) => p.timelines.push(copy), 0)) {
                  T(p.timelines.length);
                  D("");
                }
              }}
            />
          ) : modal === "Continuous Cinema" ? (
            <FlightStudio
              clips={cs}
              index={index}
              aspect={sizes[t.ratio][0] / sizes[t.ratio][1]}
              apply={(patches) => {
                if (edit((_, __, t) => applyFlight(t.clips, index, patches)))
                  D("");
              }}
            />
          ) : modal === "World Continuity" ? (
            <Continuity
              clips={cs}
              index={index}
              apply={(source, start, end, scope) => {
                if (
                  edit((_, __, t) => carry(t.clips, source, start, end, scope))
                )
                  D("");
              }}
            />
          ) : modal === "World Builder" ? (
            <WorldBuilder
              dimensions={sizes[t.ratio]}
              scene={s}
              frame={local}
              apply={(world, space) => {
                if (
                  edit((_, __, ___, clip) =>
                    revise(clip, { world, space }, "World Builder"),
                  )
                )
                  D("");
              }}
            />
          ) : studio ? (
            <DesignStudio
              presets={[...p.assets, ...lib.global].filter(
                (a) =>
                  !a.archived &&
                  a.kind === "Camera" &&
                  a.tags?.includes("Transition Studio"),
              )}
              cut={{ clips: cs, index }}
              aspect={sizes[t.ratio][0] / sizes[t.ratio][1]}
              spec={studio}
              scene={s}
              frame={local}
              prefs={prefs}
              agent={desktop && prefs.mode !== "Manual"}
              apply={(value, name) => {
                if (
                  edit((_, p, __, c) => {
                    revise(c, value, studio.name);
                    if (name)
                      p.assets.push({
                        id: id(),
                        name,
                        kind: studio.group,
                        tags: [studio.name],
                        scene: structuredClone(c.scene),
                      });
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Acting Studio" ? (
            <ActingStudio
              clip={c}
              project={p}
              frame={local}
              apply={(patch, all) => {
                if (edit((_, p, __, clip) => direct(p, clip, patch, all)))
                  D("");
              }}
            />
          ) : modal === "Motion Studio" ? (
            <MotionStudio
              scene={s}
              frame={local}
              apply={(value, name) => {
                if (
                  edit((_, p, __, c) => {
                    revise(c, value, "Motion Studio");
                    if (name)
                      p.assets.push({
                        id: id(),
                        name,
                        kind: "Performance",
                        tags: ["Motion"],
                        scene: structuredClone(c.scene),
                      });
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Speech Intelligence" ? (
            <SyncStudio
              timeline={t}
              index={index}
              offset={offset}
              apply={(patch) => {
                if (
                  edit((_, __, ___, clip) => revise(clip, patch, "Speech sync"))
                )
                  D("");
              }}
            />
          ) : modal === "Expression Studio" ? (
            <ExpressionStudio
              clip={c}
              tracks={t.tracks ?? []}
              frame={local}
              offset={offset}
              apply={(patch) => {
                if (
                  edit((_, __, ___, clip) =>
                    revise(clip, patch, "Expression Studio"),
                  )
                )
                  D("");
              }}
            />
          ) : modal === "Rig Studio" ? (
            <RigStudio
              scene={s}
              frame={local}
              apply={(value, name) => {
                if (
                  edit((_, p, __, c) => {
                    revise(c, value, "Rig Studio");
                    if (name)
                      p.assets.push({
                        id: id(),
                        name,
                        kind: "Performance",
                        tags: ["Rig"],
                        scene: structuredClone(c.scene),
                      });
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Wardrobe Studio" ? (
            <Wardrobe
              scene={s}
              assets={p.assets}
              apply={(value, name) => {
                if (
                  edit((_, p, __, c) => {
                    revise(c, value, "Wardrobe Studio");
                    if (name)
                      p.assets.push({
                        id: id(),
                        name,
                        kind: "Character",
                        tags: ["Wardrobe"],
                        scene: structuredClone(c.scene),
                      });
                  })
                )
                  D("");
              }}
            />
          ) : modal === "Character Studio" ? (
            <CharacterStudio
              scene={s}
              prefs={prefs}
              agent={desktop && prefs.mode !== "Manual"}
              apply={(look, save) => {
                if (
                  edit((_, p, __, c) => {
                    revise(c, look, "Character Studio");
                    if (save)
                      p.assets.push({
                        id: id(),
                        name: look.actor,
                        kind: "Character",
                        scene: structuredClone(c.scene),
                      });
                  })
                )
                  D("");
              }}
            />
          ) : modal === "New project" ? (
            <form
              className="new-project"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const name = String(form.get("name")).trim();
                if (!name) return;
                const next = blankProject(
                  name,
                  form.get("ratio") as Timeline["ratio"],
                );
                createProject(next);
              }}
            >
              <label>
                Project name
                <input
                  data-initial
                  name="name"
                  required
                  pattern=".*\S.*"
                  maxLength={100}
                  placeholder="Untitled project"
                />
              </label>
              <label>
                Aspect ratio
                <select name="ratio">
                  {Object.keys(sizes).map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <button type="submit" className="accent">
                Create project
              </button>
            </form>
          ) : modal === "Commands" ? (
            <Commands items={commands()} close={() => D("")} />
          ) : modal === "Go to frame" ? (
            <form
              method="dialog"
              onSubmit={(e) => {
                e.preventDefault();
                const input = e.currentTarget.elements.namedItem(
                  "position",
                ) as HTMLInputElement;
                const next = parsePosition(input.value, n);
                if (next === null) {
                  input.setCustomValidity(
                    `Enter frame 0–${n - 1} or a timecode up to ${clock(n - 1)}`,
                  );
                  input.reportValidity();
                  return;
                }
                jump(next);
                D("");
              }}
            >
              <label className="position-field">
                Frame (0–{n - 1}) or MM:SS:FF
                <input
                  data-initial
                  name="position"
                  defaultValue={frame}
                  onInput={(e) => e.currentTarget.setCustomValidity("")}
                  onFocus={(e) => e.target.select()}
                  required
                />
              </label>
              <button type="submit" className="accent">
                Go
              </button>
            </form>
          ) : modal === "Versions" ? (
            <Versions
              save={async (name) => {
                await persist(lib, name);
              }}
              restore={(project) =>
                createProject({
                  ...project,
                  name: project.name + " (restored)",
                })
              }
            />
          ) : modal === "Settings" ? (
            <SettingsPage
              prefs={prefs}
              settings={settings}
              reset={() => {
                localStorage.removeItem("agentProfiles");
                localStorage.studioSettings =
                  JSON.stringify(defaultsForSettings);
                config(defaultsForSettings);
              }}
            />
          ) : modal === "Export" ? (
            <>
              <p>
                {t.name} · {sizes[t.ratio].join(" × ")} · {clock(n)} ·{" "}
                {issues.length} preflight flags
              </p>
              <button
                className="accent"
                onClick={() => {
                  jump(frame);
                  D("");
                  cancel.current = new AbortController();
                  task("Rendering…", () =>
                    render(t, B, cancel.current.signal, prefs.renderer),
                  );
                }}
              >
                Export timeline MP4
              </button>
              <h4>Render Manager</h4>
              <button
                onClick={() => {
                  const snapshot = structuredClone(t);
                  queue.add("Exchange · " + snapshot.name, (c) =>
                    render(
                      snapshot,
                      c.progress,
                      c.signal,
                      prefs.renderer,
                      false,
                      undefined,
                      c,
                      true,
                    ),
                  );
                }}
              >
                Queue professional exchange
              </button>
              <Recovery p={p} slot={pi} queue={queue} />
              <Portability p={p} global={lib.global} />
              <DeliveryStudio
                all={p.timelines}
                ti={ti}
                slot={pi}
                queue={queue}
                backend={prefs.renderer}
              />
              <LongForm
                all={p.timelines}
                queue={queue}
                backend={prefs.renderer}
              />
              <p>
                Smart Cache · {smartCache.count} frames in memory · local disk
                reuse
              </p>
              <button
                disabled={!!pending}
                onClick={() =>
                  void smartCache
                    .clear()
                    .then(() => {
                      showJobs([...jobs]);
                      S("Render cache cleared");
                    })
                    .catch((e) => S(String(e)))
                }
              >
                Clear render cache
              </button>
              <p>
                Background jobs use a snapshot. Keep this project window open.
                Pause and cancel apply at frame boundaries until final encoding.
              </p>
              <button
                onClick={() => {
                  const snapshot = structuredClone(t),
                    backend = prefs.renderer;
                  void enqueue(queue, {
                    timeline: snapshot,
                    slot: pi,
                    backend,
                    stamp: new Date().toISOString(),
                  }).catch((e) => S(String(e)));
                }}
              >
                Queue MP4
              </button>
              {jobs.map((j) => (
                <fieldset key={j.id} data-job={j.id}>
                  <legend>
                    #{j.id} · {j.name} · {j.state}
                  </legend>
                  <p>{j.detail}</p>
                  {["Running", "Queued"].includes(j.state) && (
                    <button onClick={() => queue.pause(j.id)}>
                      Pause #{j.id}
                    </button>
                  )}
                  {j.state === "Paused" && (
                    <button onClick={() => queue.resume(j.id)}>
                      Resume #{j.id}
                    </button>
                  )}
                  {["Running", "Queued", "Paused"].includes(j.state) && (
                    <button onClick={() => queue.cancel(j.id)}>
                      Cancel #{j.id}
                    </button>
                  )}
                </fieldset>
              ))}
              <button
                onClick={() => {
                  D("");
                  try {
                    const link = document.createElement("a");
                    const url = URL.createObjectURL(
                      new Blob([JSON.stringify(compile(t), null, 2)], {
                        type: "application/json",
                      }),
                    );
                    link.href = url;
                    link.download = `${t.name}.vascene`;
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 60000);
                  } catch (e) {
                    S(String(e));
                  }
                }}
              >
                Export runtime scene (.vascene)
              </button>
              <small>
                Editable timeline only. Video and audio files stay local. Pack a
                .vagent to include media and project history.
              </small>
              <h4>Windows director · separate template</h4>
              <p>
                Render the 8s portrait Lab scene using this actor’s colors,
                glasses and prop glow. Requires installed animate-true-shorts,
                configured Python and MSVC.
              </p>
              <button
                onClick={() => {
                  D("");
                  task("Building Lab + Foley + QA…", () =>
                    invoke("lab", {
                      options: JSON.stringify(
                        compile({ ...t, clips: [c], tracks: [] }),
                      ),
                      python: prefs.python,
                      job: id(),
                    }),
                  );
                }}
              >
                Render Lab with QA
              </button>
            </>
          ) : (
            <>
              {(modal === "Projects" || modal === "Open copy") && (
                <>
                  {modal === "Projects" && (
                    <button
                      disabled={!!busy}
                      onClick={async () => {
                        D("");
                        try {
                          const url = URL.createObjectURL(await pack(p));
                          const link = document.createElement("a");
                          link.href = url;
                          link.download = p.name + ".vagent";
                          link.click();
                          setTimeout(() => URL.revokeObjectURL(url), 60000);
                        } catch (e) {
                          S(String(e));
                        }
                      }}
                    >
                      Pack current project with media
                    </button>
                  )}
                  <label>
                    Open copy
                    <input
                      type="file"
                      accept=".vagent,.vascene"
                      disabled={!!busy}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        D("");
                        B("Restoring…");
                        try {
                          const restored = file.name
                            .toLowerCase()
                            .endsWith(".vascene")
                            ? await importScene(
                                JSON.parse(
                                  new TextDecoder("utf-8", {
                                    fatal: true,
                                  }).decode(await file.arrayBuffer()),
                                ),
                                source,
                              )
                            : await unpack(file);
                          if (current.current !== lib)
                            throw Error("Library changed, try again");
                          await createProject(restored);
                        } catch (e) {
                          S(String(e));
                        } finally {
                          B("");
                        }
                      }}
                    />
                  </label>
                </>
              )}
              {modal === "Projects" &&
                lib.projects.map((x, i) => (
                  <button
                    className="finding"
                    key={i}
                    onClick={() => {
                      enter(i);
                    }}
                  >
                    {x.name} · {x.timelines.length} timelines
                  </button>
                ))}
              {modal !== "Open copy" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget),
                      name = String(data.get("name")).trim();
                    if (!name) return;
                    if (modal === "Projects") {
                      void createProject(blankProject(name));
                    } else {
                      if (
                        !edit(
                          (_, p) =>
                            p.timelines.push(
                              data.has("copy")
                                ? {
                                    ...structuredClone(t),
                                    name,
                                    plan: undefined,
                                  }
                                : {
                                    name,
                                    ratio: t.ratio,
                                    script: "",
                                    clips: [],
                                  },
                            ),
                          0,
                        )
                      )
                        return;
                      T(p.timelines.length);
                    }
                    D("");
                  }}
                >
                  <input
                    name="name"
                    required
                    placeholder={
                      modal === "Projects"
                        ? "New project name"
                        : "Timeline name"
                    }
                  />
                  {modal === "Timeline" && (
                    <label>
                      Copy current edit
                      <input name="copy" type="checkbox" />
                    </label>
                  )}
                  <button className="accent">Create</button>
                </form>
              )}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  const { library, writer, message, pending } = await startup();
  const open = (initial: Library, notice = message) =>
    root.render(<Studio initial={initial} writer={writer} message={notice} />);
  if (slot !== null && !library?.projects[slot])
    throw Error(
      "Project not found. Open the dashboard to select another project.",
    );
  const seed = library ?? fresh();
  if (slot !== null && seed.projects[slot]?.build && !pending)
    return root.render(<LiveBuild initial={seed.projects[slot]} index={slot} />);
  if (!library && desktop && !pending)
    await writer.write(JSON.stringify(seed), null, 100);
  if (!pending) return open(seed);
  const recover = async () => {
    if (slot === null && desktop) {
      try {
        await writer.write(JSON.stringify(pending), null, 100);
        localStorage.removeItem(draftKey);
        open(pending, "Recovered pending edits.");
      } catch (e) {
        root.render(<p>{String(e)}</p>);
      }
      return;
    }
    open(
      pending,
      "Recovered pending edits. Save now or continue editing to commit a revision.",
    );
  };
  root.render(
    <Modal title="Recover interrupted save" close={recover}>
      <p>
        A pending library differs from the saved version. Recover it to review
        the changes, or discard it to reopen the last saved version.
      </p>
      <button className="accent" onClick={recover}>
        Recover edits
      </button>
      <button
        onClick={async () => {
          localStorage.removeItem(draftKey);
          if (!library && desktop)
            await writer.write(JSON.stringify(seed), null, 100);
          open(seed);
        }}
      >
        Discard pending edits
      </button>
    </Modal>,
  );
}
boot().catch((e) =>
  root.render(<p>Couldn't open the local library: {String(e)}</p>),
);
