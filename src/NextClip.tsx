import { useLayoutEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Sparkles } from "lucide-react";
import { GenerationStatus } from "./Dashboard";
import { ShotPreview } from "./ShotPreview";
import { ResponseStream, runAgent } from "./agent";
import { nextClip, nextClipRequest } from "./setup";
import { id, sizes, type Clip, type Profile, type Timeline } from "./model";
import type { defaultsForSettings } from "./storage";

export function NextClip({
  timeline,
  assets,
  brief,
  creator,
  prefs,
  append,
  enable,
}: {
  timeline: Timeline;
  assets: import("./model").Asset[];
  brief: string;
  creator: Profile;
  prefs: typeof defaultsForSettings;
  append: (shot: Clip, request: string) => boolean;
  enable: () => void;
}) {
  const [text, write] = useState(""),
    [progress, status] = useState(""),
    [error, report] = useState(""),
    [draft, review] = useState<Clip>(),
    [at, seek] = useState(0);
  const active = useRef("");
  const [width, height] = sizes[timeline.ratio];
  const last = timeline.clips.at(-1);
  function cancel() {
    const job = active.current;
    active.current = "";
    if (job) void invoke("cancel_agent", { job }).catch(() => {});
  }
  useLayoutEffect(() => cancel, []);
  function add(shot: Clip) {
    if (!append(shot, text.trim()))
      report(
        "Could not add this clip. Check timeline locks or reopen the prompt.",
      );
  }
  async function generate() {
    if (active.current || !text.trim() || prefs.mode === "Manual") return;
    const job = id();
    active.current = job;
    report("");
    review(undefined);
    status("Starting Video Agent…");
    try {
      const request = nextClipRequest(
        timeline,
        brief,
        text.trim(),
        creator,
        assets,
      );
      const raw = await runAgent(prefs, request, job, (value) => {
        if (active.current === job) status(value);
      });
      if (active.current !== job) return;
      const shot = nextClip(
        new ResponseStream(prefs.adapter).json(raw),
        timeline,
        assets,
      );
      if (prefs.mode === "Autonomous") add(shot);
      else {
        seek(0);
        review(shot);
      }
    } catch (e) {
      if (active.current === job) report(String(e).slice(0, 500));
    } finally {
      if (active.current === job) {
        active.current = "";
        status("");
      }
    }
  }
  return (
    <div className="next-clip">
      <small>
        {timeline.name} · {timeline.ratio} ·{" "}
        {last
          ? `After ${timeline.clips.length}. ${last.scene.title}`
          : "First clip"}
      </small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void generate();
        }}
      >
        <label htmlFor="next-brief">What happens next?</label>
        <textarea
          id="next-brief"
          data-initial
          rows={5}
          value={text}
          disabled={!!progress}
          placeholder="Describe the action, setting, camera move or duration…"
          onChange={(e) => {
            write(e.target.value);
            review(undefined);
            report("");
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              (e.ctrlKey || e.metaKey) &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {prefs.mode === "Manual" ? (
          <button type="button" onClick={enable}>
            Enable Assisted mode to generate
          </button>
        ) : (
          !progress && (
            <div className="row">
              <small className="grow">
                {prefs.mode === "Autonomous"
                  ? "Adds one clip automatically"
                  : "Preview before adding"}
              </small>
              <button className="accent" type="submit" disabled={!text.trim()}>
                <Sparkles />
                {draft ? "Regenerate" : "Generate clip"}
              </button>
            </div>
          )
        )}
      </form>
      {progress && (
        <GenerationStatus
          editor
          progress={progress}
          cancel={() => {
            cancel();
            status("");
          }}
          mode={prefs.mode}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {draft && (
        <div className="clip-result">
          <h3>
            {draft.scene.title} · {(draft.end / 30).toFixed(2)}s
          </h3>
          <ShotPreview
            scene={draft.scene}
            aspect={width / height}
            at={at}
            seek={seek}
          />
          <button className="accent" onClick={() => add(draft)}>
            Add to storyboard
          </button>
        </div>
      )}
    </div>
  );
}
