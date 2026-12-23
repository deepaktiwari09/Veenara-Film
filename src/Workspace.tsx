import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  clamp,
  defaults,
  fit,
  loadLayouts,
  ruler,
  type Layout,
  type Space,
} from "./layout";
import { sizes, type Timeline } from "./model";
import { isTauri } from "@tauri-apps/api/core";

export const clock = (f: number) =>
  [Math.floor(f / 1800), Math.floor(f / 30) % 60, f % 30]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
export function useWorkspace(project: number | null) {
  const key =
    project === null ? "studio.workspaces" : `studio.workspaces.${project}`;
  const [state, set] = useState(() =>
    loadLayouts(
      localStorage.getItem(key) ?? localStorage.getItem("studio.workspaces"),
    ),
  );
  const [size, resize] = useState(() => [innerWidth, innerHeight]);
  const [focus, setFocus] = useState(false);
  const [saved, mark] = useState(true);
  useEffect(() => {
    const sync = () => resize([innerWidth, innerHeight]);
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);
  useEffect(() => {
    try {
      if (project !== null || !isTauri())
        localStorage.setItem(key, JSON.stringify(state));
      mark(true);
    } catch {
      mark(false);
    }
  }, [state, key, project]);
  const { active, layouts } = state;
  const layout = layouts[active];
  function update(changes: Partial<Layout>) {
    set((s) => ({
      ...s,
      layouts: {
        ...s.layouts,
        [s.active]: { ...s.layouts[s.active], ...changes },
      },
    }));
  }
  function switchTo(active: Space) {
    setFocus(false);
    set((s) => ({ ...s, active }));
  }
  function reset() {
    setFocus(false);
    update(defaults[active]);
  }
  const visible = focus
    ? { ...layout, library: false, inspector: false, compact: true }
    : layout;
  const panel = fit(visible, size[0], size[1]);
  function handle(side: keyof typeof panel) {
    const min =
      side === "bottom"
        ? 208
        : side === "right"
          ? 280
          : layout.tab === "Catalog"
            ? 285
            : 220;
    const max =
      side === "bottom"
        ? Math.min(540, size[1] - 390)
        : Math.min(
            640,
            Math.max(1000, size[0]) -
              426 -
              (side === "left" ? panel.right : panel.left),
          );
    return (
      <Grip
        side={side}
        value={panel[side]}
        change={(n) => update({ [side]: clamp(n, min, max) })}
      />
    );
  }
  return {
    active,
    layout,
    visible,
    panel,
    handle,
    focus,
    setFocus,
    reset,
    switchTo,
    update,
    saved,
  };
}
function Grip({
  side,
  value,
  change,
}: {
  side: "left" | "right" | "bottom";
  value: number;
  change: (v: number) => void;
}) {
  const start = useRef({ at: 0, size: 0 });
  const vertical = side === "bottom",
    direction = side === "left" ? 1 : -1;
  const name = vertical
    ? "timeline"
    : side === "left"
      ? "library"
      : "inspector";
  return (
    <button
      type="button"
      className={`grip grip-${side}`}
      title={`Resize ${name} · drag or use arrow keys`}
      aria-label={`Resize ${name}, ${value} pixels. Use arrow keys.`}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        start.current = { at: vertical ? e.clientY : e.clientX, size: value };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId) && e.buttons === 1)
          change(
            start.current.size +
              direction *
                ((vertical ? e.clientY : e.clientX) - start.current.at),
          );
      }}
      onKeyDown={(e) => {
        const delta = vertical
          ? ({ ArrowUp: -1, ArrowDown: 1 } as Record<string, number>)[e.key]
          : ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
        if (delta) {
          e.preventDefault();
          e.stopPropagation();
          change(value + direction * delta * 12);
        }
      }}
    />
  );
}

export type Command = { label: string; keys?: string; run: () => void };
export function Commands({
  items,
  close,
}: {
  items: Command[];
  close: () => void;
}) {
  const [q, search] = useState("");
  const [index, move] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const results = items.filter((item) =>
    q
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((word) => item.label.toLowerCase().includes(word)),
  );
  const selected = Math.min(index, results.length - 1);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  useLayoutEffect(() => {
    document
      .getElementById(`cmd-${selected}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selected, q]);
  function run(c: Command) {
    close();
    c.run();
  }
  return (
    <div className="commands">
      <input
        ref={ref}
        type="search"
        aria-label="Find command or shot"
        placeholder="Search actions, timelines and shots…"
        autoComplete="off"
        value={q}
        onChange={(e) => {
          search(e.target.value);
          move(0);
        }}
        onKeyDown={(e) => {
          if (!results.length || e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            run(results[selected]);
          }
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            move(
              (selected + (e.key === "ArrowUp" ? -1 : 1) + results.length) %
                results.length,
            );
          }
        }}
      />
      <small role="status">
        {results.length
          ? `${results.length} matches · ↑ ↓ choose · Enter run`
          : "No matches"}
      </small>
      <div>
        {results.map((item, i) => (
          <button
            key={item.label}
            id={`cmd-${i}`}
            className={i === selected ? "active" : ""}
            onClick={() => run(item)}
          >
            {item.label}
            {item.keys && <kbd>{item.keys}</kbd>}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Stage({
  ratio,
  zoom,
  guides,
  children,
}: {
  ratio: Timeline["ratio"];
  zoom: number;
  guides: Layout["guides"];
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, h] = sizes[ratio];
  const pan = useRef({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const center = () => {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(el);
    return () => observer.disconnect();
  }, [zoom, ratio]);
  return (
    <div
      className="stage"
      ref={ref}
      title="Zoom in, then Alt-drag or middle-drag to pan"
      onPointerDownCapture={(e) => {
        if (!e.isPrimary || !(e.button === 1 || (e.button === 0 && e.altKey)))
          return;
        e.preventDefault();
        e.stopPropagation();
        const el = e.currentTarget;
        pan.current = {
          x: el.scrollLeft + e.clientX,
          y: el.scrollTop + e.clientY,
        };
        el.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const el = e.currentTarget;
        if (el.hasPointerCapture(e.pointerId)) {
          el.scrollLeft = pan.current.x - e.clientX;
          el.scrollTop = pan.current.y - e.clientY;
        }
      }}
    >
      <div
        className="picture"
        style={{
          aspectRatio: `${w}/${h}`,
          width: `min(${100 * zoom}cqw, ${(100 * zoom * w) / h}cqh)`,
        }}
      >
        {children}
        {(guides === "Thirds" || guides === "Both") && (
          <div aria-hidden className="thirds" />
        )}
        {(guides === "Safe area" || guides === "Both") && (
          <div aria-hidden className="safe-area" />
        )}
      </div>
    </div>
  );
}
export function TimelineView({
  frame,
  n,
  zoom,
  children,
}: {
  frame: number;
  n: number;
  zoom: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, set] = useState(1000);
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => set(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = ref.current!,
      x = (el.clientWidth * zoom * frame) / n;
    if (x < el.scrollLeft || x > el.scrollLeft + el.clientWidth - 1)
      el.scrollLeft = x - el.clientWidth / 3;
  }, [frame, n, width, zoom]);
  return (
    <div ref={ref} className="timeline-scroll">
      <div className="tracks" style={{ width: `${zoom * 100}%` }}>
        <div className="ruler" aria-hidden>
          {ruler(n, width * zoom).map((f) => (
            <span key={f} style={{ left: `${(100 * f) / n}%` }}>
              {clock(f)}
            </span>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}
