import { useEffect, useRef, useState } from "react";
import { render } from "./render";
import { hardware } from "./hardware";
import { ProxyFrames, type ProxyMode } from "./proxies";
import type { Timeline } from "./model";
export function useProxy(t: Timeline, frame: number, play: boolean) {
  const [mode, select] = useState<ProxyMode>("Auto"),
    [progress, status] = useState(""),
    [moving, scrub] = useState(false),
    [error, report] = useState("");
  const [ready, set] = useState<{ timeline: Timeline; cache: ProxyFrames }>();
  const active = useRef<AbortController | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    set(undefined);
    status("");
    report("");
    scrub(false);
    return () => {
      active.current?.abort();
      active.current = null;
      window.clearTimeout(timer.current);
    };
  }, [t]);
  function seeking() {
    scrub(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => scrub(false), 180);
  }
  async function build() {
    if (active.current) return;
    const controller = new AbortController(),
      cache = new ProxyFrames(hardware().proxy * 1024 * 1024);
    active.current = controller;
    status("Preparing…");
    report("");
    try {
      await render(
        t,
        (text) => {
          if (!controller.signal.aborted)
            status(text.replace("Analyzing frame", "Proxy"));
        },
        controller.signal,
        "Canvas",
        false,
        (canvas) => cache.add(canvas.toDataURL("image/jpeg", 0.82)),
      );
      if (!controller.signal.aborted) set({ timeline: t, cache });
    } catch (e) {
      if (!controller.signal.aborted) report(String(e));
    } finally {
      if (active.current === controller) {
        status("");
        active.current = null;
      }
    }
  }
  const cache = ready?.timeline === t ? ready.cache : undefined;
  return {
    mode,
    select,
    progress,
    error,
    seeking,
    build,
    stop: () => active.current?.abort(),
    drop: () => set(undefined),
    count: cache?.frames.length,
    src: cache?.pick(frame, mode, moving || play),
  };
}
