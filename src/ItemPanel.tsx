import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import { Undo2, Redo2, X, ArrowUp } from "lucide-react";
import { runAgent, ResponseStream } from "./agent";
import { id, groups, type Scene, type Snapshot } from "./model";
import type { defaultsForSettings } from "./storage";
import {
  applyItem,
  itemRequest,
  labelOf,
  parseItemReply,
  restoreItem,
  versionsOf,
  type Item,
  type ItemReply,
} from "./itemEdits";
import "./itemPanel.css";

const tabs = ["Inspect", "Video Agent", "History"] as const;
export type PanelOptions = {
  prefs: typeof defaultsForSettings;
  brief: string;
  busy: boolean;
  settings: () => void;
};
type Props<T extends Item> = PanelOptions & {
  item: T;
  update: (fn: (target: T) => void) => boolean;
  close: () => void;
  preview: ReactNode;
  previous: (v: Snapshot & { start: number }) => ReactNode;
  children?: ReactNode;
  readOnly?: boolean;
  context: string;
};
export function ItemPanel<T extends Item>(props: Props<T>) {
  const { item, update, close, prefs, readOnly, context, preview, children } =
    props;
  const [tab, select] = useState<number>(0),
    [text, write] = useState(""),
    [error, warn] = useState(""),
    [working, work] = useState(false);
  const [expanded, expand] = useState<number>();
  const [draft, propose] = useState<{
    reply: ItemReply;
    turn: number;
    basis: string;
  }>();
  const prefix = useId(),
    active = useRef(""),
    latest = useRef(props);
  const asset = "kind" in item;
  const versions = versionsOf(item),
    scene = item.scene,
    log = item.conversation ?? [];
  const disabled = !!readOnly || working || props.busy;
  const basis = JSON.stringify([
    item.id,
    versions.length,
    scene,
    asset ? item.name : item.locks,
    prefs.mode,
    prefs.adapter,
    prefs.model,
  ]);
  useLayoutEffect(() => {
    latest.current = props;
  });
  function cancel() {
    const job = active.current;
    active.current = "";
    if (job) void invoke("cancel_agent", { job }).catch(() => {});
  }
  useLayoutEffect(() => () => cancel(), []);
  async function send() {
    const request = text.trim();
    if (!request || active.current || disabled || prefs.mode === "Manual")
      return;
    const job = (active.current = id());
    work(true);
    warn("");
    try {
      const raw = await runAgent(
        prefs,
        itemRequest(item, request, props.brief),
        job,
        () => {},
      );
      if (active.current !== job) return;
      const current = latest.current;
      if (current.item !== item || current.prefs !== prefs)
        throw Error("The selection or settings changed. Send again.");
      const reply = parseItemReply(new ResponseStream(prefs.adapter).json(raw));
      const changes = !!(reply.patch || reply.details);
      if (changes) applyItem(structuredClone(item), reply, request);
      const auto =
        changes &&
        prefs.mode === "Autonomous" &&
        !(asset
          ? item.kind === "Character"
          : Object.keys(reply.patch ?? {}).some((k) =>
              groups.Character.some((field) => field === k),
            ));
      if (
        current.update((target) => {
          (target.conversation ??= []).push({
            request,
            reply: reply.message,
            at: Date.now(),
            result: auto ? "Applied" : changes ? "Proposed" : "Reply",
          });
          if (auto) applyItem(target, reply, request);
        })
      ) {
        write("");
        if (changes && !auto) propose({ reply, turn: log.length, basis });
      }
    } catch (e) {
      if (active.current === job) warn(String(e).slice(0, 600));
    } finally {
      if (active.current === job) {
        active.current = "";
        work(false);
      }
    }
  }
  function decide(apply: boolean) {
    if (!draft) return;
    if (
      update((target) => {
        const turn = target.conversation?.[draft.turn];
        if (!turn || turn.reply !== draft.reply.message)
          throw Error("This proposal is no longer current.");
        if (apply) applyItem(target, draft.reply, turn.request);
        turn.result = apply ? "Applied" : "Discarded";
      })
    )
      propose(undefined);
  }
  return (
    <>
      <header className="item-tabs" role="tablist" aria-label="Selected item">
        {tabs.map((name, i) => (
          <button
            key={name}
            type="button"
            id={`${prefix}-${i}`}
            role="tab"
            aria-selected={tab === i}
            tabIndex={tab === i ? 0 : -1}
            onClick={() => select(i)}
            onKeyDown={(e) => {
              const to = (
                {
                  ArrowLeft: (i + 2) % 3,
                  ArrowRight: (i + 1) % 3,
                  Home: 0,
                  End: 2,
                } as Record<string, number>
              )[e.key];
              if (to === undefined) return;
              e.preventDefault();
              e.stopPropagation();
              select(to);
              document.getElementById(`${prefix}-${to}`)?.focus();
            }}
          >
            {name}
          </button>
        ))}
      </header>
      <section
        onKeyDown={(e) => {
          if (
            !(e.ctrlKey || e.metaKey) ||
            e.altKey ||
            (e.target as HTMLElement).closest(
              "input,textarea,select,[contenteditable]",
            )
          )
            return;
          const k = e.key.toLowerCase();
          if (k !== "z" && k !== "y") return;
          e.preventDefault();
          e.stopPropagation();
          const redo = k === "y" || e.shiftKey;
          if (
            !disabled &&
            (redo
              ? item.redoItems?.length
              : (item.undoItems ?? versions).length)
          )
            update((target) => restoreItem(target, redo ? "redo" : "undo"));
        }}
        className="item-panel"
        key={tab}
        role="tabpanel"
        aria-labelledby={`${prefix}-${tab}`}
      >
        <div className="item-title">
          <div>
            <small>
              {context} · v{versions.length + 1}
            </small>
            <h3>{labelOf(item)}</h3>
          </div>
          <button
            onClick={close}
            aria-label="Return to project agent"
            title="Return to project agent"
          >
            <X />
          </button>
        </div>
        {tab === 0 && (
          <>
            <div className="item-preview">{preview}</div>
            {!asset && children}
            {!asset && (
              <>
                <dl>
                  <dt>Source frames</dt>
                  <dd>
                    {item.start}–{item.end - 1} ·{" "}
                    {((item.end - item.start) / 30).toFixed(2)}s
                  </dd>
                  <dt>Locks</dt>
                  <dd>{item.locks.join(", ") || "None"}</dd>
                  <dt>Cast</dt>
                  <dd>
                    {scene.castMode === "Off screen"
                      ? "Off screen"
                      : scene.actor}
                  </dd>
                  <dt>Location</dt>
                  <dd>
                    {scene.space
                      ? "XYZ stage"
                      : scene.backdrop === "Custom"
                        ? "Custom"
                        : scene.setting}
                  </dd>
                  <dt>Camera</dt>
                  <dd>
                    {scene.cameraMove ?? scene.camera} · {scene.zoom}×
                  </dd>
                </dl>
                <form
                  key={versions.length}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    const patch = Object.fromEntries(
                      [...form.entries()].filter(
                        ([k, v]) => v !== scene[k as keyof Scene],
                      ),
                    );
                    if (Object.keys(patch).length)
                      update((c) =>
                        applyItem(c, { message: "", patch }, "Inspect"),
                      );
                  }}
                >
                  <label>
                    Scene title
                    <input
                      name="title"
                      required
                      maxLength={80}
                      defaultValue={scene.title}
                    />
                  </label>
                  {!item.media && (
                    <>
                      <label>
                        Scene direction
                        <textarea name="prompt" defaultValue={scene.prompt} />
                      </label>
                      <label>
                        Script
                        <textarea name="script" defaultValue={scene.script} />
                      </label>
                    </>
                  )}
                  <button disabled={disabled} className="accent">
                    Save scene
                  </button>
                </form>
              </>
            )}
            {asset && children}
            {!(asset && item.sound) &&
              Object.entries(groups).map(([group, keys]) => {
                const entries = keys.filter((k) => scene[k] !== undefined);
                return (
                  entries.length > 0 && (
                    <details key={group}>
                      <summary>
                        {group === "Audio" ? "Scene volume" : group} ·{" "}
                        {entries.length}
                      </summary>
                      <dl>
                        {entries.map((k) => (
                          <div key={k}>
                            <dt>{k}</dt>
                            <dd>
                              {typeof scene[k] === "object" ? (
                                <pre>{JSON.stringify(scene[k], null, 2)}</pre>
                              ) : (
                                String(scene[k])
                              )}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  )
                );
              })}
            <details>
              <summary>All source details</summary>
              <pre>
                {JSON.stringify(
                  {
                    ...item,
                    conversation: undefined,
                    versions: undefined,
                    history: undefined,
                    media: item.media?.name,
                  },
                  null,
                  2,
                )}
              </pre>
            </details>
          </>
        )}
        {tab === 1 && (
          <>
            <small>
              {prefs.mode} · {prefs.adapter} · This {asset ? "asset" : "clip"}{" "}
              only
            </small>
            <Thread item={item} />
            {prefs.mode === "Manual" && (
              <button onClick={props.settings}>
                Enable Video Agent in Settings
              </button>
            )}
            {draft ? (
              <>
                <details open>
                  <summary>Proposed changes</summary>
                  <pre>
                    {JSON.stringify(
                      { ...draft.reply, message: undefined },
                      null,
                      2,
                    )}
                  </pre>
                </details>
                <button
                  className="accent"
                  disabled={disabled || basis !== draft.basis}
                  onClick={() => decide(true)}
                >
                  Apply changes
                </button>
                <button
                  onClick={() => {
                    if (basis !== draft.basis) propose(undefined);
                    else decide(false);
                  }}
                >
                  Discard
                </button>
                {basis !== draft.basis && (
                  <p>Item changed. Discard and request a fresh edit.</p>
                )}
              </>
            ) : (
              <>
                <textarea
                  aria-label="Video Agent request"
                  placeholder={`Ask about ${labelOf(item)} or describe a change…`}
                  disabled={disabled}
                  value={text}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                {working ? (
                  <button
                    onClick={() => {
                      cancel();
                      work(false);
                    }}
                  >
                    Cancel request
                  </button>
                ) : (
                  <button
                    className="accent"
                    disabled={
                      disabled || !text.trim() || prefs.mode === "Manual"
                    }
                    onClick={send}
                  >
                    Send <ArrowUp />
                  </button>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </>
        )}
        {tab === 2 && (
          <>
            <div className="row">
              <button
                disabled={disabled || !(item.undoItems ?? versions).length}
                onClick={() => update((t) => restoreItem(t, "undo"))}
              >
                <Undo2 />
                Undo
              </button>
              <button
                disabled={disabled || !item.redoItems?.length}
                onClick={() => update((t) => restoreItem(t, "redo"))}
              >
                <Redo2 />
                Redo
              </button>
            </div>
            <h4>Changes · {versions.length}</h4>
            {!versions.length && <p>No revisions yet.</p>}
            {versions
              .map((v, i) => (
                <details
                  key={i}
                  open={expanded === i}
                  onToggle={(e) => {
                    if (e.currentTarget.open) expand(i);
                    else
                      expand((current) =>
                        current === i ? undefined : current,
                      );
                  }}
                >
                  <summary>
                    v{i + 1} · Before {v.note ?? "publishing"}
                  </summary>
                  <p>
                    {v.scene.title} · {v.scene.frames} frames
                  </p>
                  {expanded === i && (
                    <>
                      <div className="item-preview">
                        {props.previous({
                          ...v,
                          start: "start" in v ? v.start : (v.range?.[0] ?? 0),
                        })}
                      </div>
                      <details>
                        <summary>Revision details</summary>
                        <pre>
                          {JSON.stringify(
                            {
                              ...v,
                              media: "media" in v ? v.media?.name : undefined,
                            },
                            null,
                            2,
                          )}
                        </pre>
                      </details>
                    </>
                  )}
                  <button
                    disabled={disabled}
                    onClick={() => update((t) => restoreItem(t, i))}
                  >
                    Restore v{i + 1} as new version
                  </button>
                </details>
              ))
              .reverse()}
            {!asset && item.notes.map((n, i) => <p key={i}>{n}</p>)}
            <h4>Conversation · {log.length}</h4>
            <Thread item={item} />
          </>
        )}
      </section>
    </>
  );
}
function Thread({ item }: { item: Item }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [item.conversation?.length]);
  return (
    <div className="item-thread" ref={ref} role="log">
      {!item.conversation?.length && <p>No messages for this item yet.</p>}
      {item.conversation?.map((m, i) => (
        <div key={i}>
          <small>You · {new Date(m.at).toLocaleString()}</small>
          <p>{m.request}</p>
          <small>Video Agent · {m.result}</small>
          <p>{m.reply}</p>
        </div>
      ))}
    </div>
  );
}
