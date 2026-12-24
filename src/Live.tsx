import { useRef, useState, useLayoutEffect, type ReactNode } from "react";
import { bounds, moved, type Target } from "./engine/stage";
import { sizes, type Scene, type Timeline } from "./model";

type Props = {
  clipId: string;
  scene: Scene;
  frame: number;
  ratio: Timeline["ratio"];
  playing: boolean;
  locked: (target: Target) => boolean;
  commit: (patch: Partial<Scene>, note: string) => void;
  children: (scene: Scene) => ReactNode;
};

export function Live({
  clipId,
  scene,
  frame,
  ratio,
  playing,
  locked,
  commit,
  children,
}: Props) {
  const [target, select] = useState<Target | null>(null);
  const [draft, preview] = useState<Partial<Scene> | null>(null);
  const drag = useRef<{
    x: number;
    y: number;
    units: number;
    scene: Scene;
    frame: number;
  } | null>(null);
  const [w, h] = sizes[ratio],
    s = draft ? { ...scene, ...draft } : scene;
  const [message, announce] = useState("");
  function cancel() {
    drag.current = null;
    preview(null);
  }
  useLayoutEffect(() => {
    cancel();
    select(null);
  }, [clipId, playing, ratio]);
  function apply(which: Target, patch: Partial<Scene>) {
    if (
      locked(which) ||
      Object.entries(patch).every(
        ([k, v]) => (scene[k as keyof Scene] ?? 0) === v,
      )
    )
      return;
    commit(patch, `Stage · ${which}`);
    announce(
      `${which} updated: ${Object.entries(patch)
        .map(([k, v]) => `${k} ${v}`)
        .join(", ")}`,
    );
  }
  function button(which: Target) {
    if (
      which === "Prop" &&
      (s.prop === "None" || (s.interaction && s.interaction !== "Off"))
    )
      return null;
    const box = bounds(s, frame, w, h, which),
      fixed = locked(which);
    const label = `${which} · ${which === "Actor" ? s.actor : s.prop}`;
    return (
      <button
        type="button"
        className="object-handle"
        aria-pressed={target === which}
        aria-disabled={fixed}
        title={`${label} · ${fixed ? "Locked" : "Drag or use arrows · Shift for larger steps · [ and ] to scale"}`}
        aria-label={`${label}. ${fixed ? "Locked" : "Use arrows to move."}`}
        style={{
          left: `${(100 * box.x) / w}%`,
          top: `${(100 * box.y) / h}%`,
          width: `${(100 * box.width) / w}%`,
          height: `${(100 * box.height) / h}%`,
          transform: `translate(-50%,-50%) rotate(${box.degrees + (which === "Prop" ? (s.propAngle ?? 0) : 0)}deg)`,
        }}
        onClick={() => select(which)}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary || e.altKey) return;
          select(which);
          if (fixed) return;
          const width =
            e.currentTarget.parentElement!.getBoundingClientRect().width;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            units: (width / w) * box.units,
            scene,
            frame,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          if (d.scene !== scene || d.frame !== frame) {
            cancel();
            return;
          }
          preview(
            moved(
              { ...scene, roll: box.degrees },
              which,
              (e.clientX - d.x) / d.units,
              (e.clientY - d.y) / d.units,
            ),
          );
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          cancel();
          if (d.scene === scene && d.frame === frame)
            apply(
              which,
              moved(
                { ...scene, roll: box.degrees },
                which,
                (e.clientX - d.x) / d.units,
                (e.clientY - d.y) / d.units,
              ),
            );
        }}
        onLostPointerCapture={cancel}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            cancel();
            select(null);
            e.stopPropagation();
            return;
          }
          if (e.key === "[" || e.key === "]") {
            e.preventDefault();
            e.stopPropagation();
            const actor = which === "Actor",
              key = actor ? "actorScale" : "propScale";
            apply(which, {
              [key]: Math.min(
                actor ? 2 : 3,
                Math.max(
                  actor ? 0.4 : 0.25,
                  Math.round(
                    ((scene[key] ?? 1) + (e.key === "[" ? -0.1 : 0.1)) * 100,
                  ) / 100,
                ),
              ),
            });
            return;
          }
          const step = e.shiftKey ? 10 : 1;
          const delta: Record<string, number[]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          };
          const d = delta[e.key];
          if (!d) return;
          e.preventDefault();
          e.stopPropagation();
          select(which);
          apply(
            which,
            moved({ ...scene, roll: box.degrees }, which, d[0], d[1]),
          );
        }}
      >
        {target === which && (
          <span>
            {fixed ? "Locked · " : ""}
            {which}
          </span>
        )}
      </button>
    );
  }
  return (
    <>
      {children(playing ? scene : s)}
      {!playing && s.castMode !== "Off screen" && (
        <div
          className="object-layer"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) select(null);
          }}
        >
          {button("Actor")}
          {button("Prop")}
        </div>
      )}
      <span className="stage-status" role="status">
        {message}
      </span>
    </>
  );
}
