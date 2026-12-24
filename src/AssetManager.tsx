import { useEffect, useMemo, useState, type ReactNode } from "react";
import { get } from "idb-keyval";
import { createPortal } from "react-dom";
import { ItemPanel, type PanelOptions } from "./ItemPanel";
import { CastSheet } from "./CastSheet";
import { AssetAudio, NewSound } from "./AudioAgent";
import { Star, Music, Bookmark } from "lucide-react";
import {
  capture,
  fork,
  matches,
  publish,
  usage,
  version,
  type Use,
} from "./assets";
import {
  groups,
  id,
  defaults,
  type Library,
  type Project,
  type Timeline,
  type Clip,
  type Asset,
  type Snapshot,
} from "./model";

type Props = {
  sidebar: HTMLElement | null;
  panel: PanelOptions;
  lib: Library;
  pi: number;
  c: Clip;
  t: Timeline;
  edit: (change: (l: Library, p: Project) => void) => boolean;
  preview: (v: Snapshot) => ReactNode;
  use: (a: Asset, global: boolean) => void;
  visit: (u: Use) => void;
};
function Listen({ source }: { source: string }) {
  const [url, set] = useState("");
  useEffect(() => {
    let active = true,
      url = "";
    get<Blob>(source)
      .then((blob) => {
        if (active) set(blob ? (url = URL.createObjectURL(blob)) : "missing");
      })
      .catch(() => {
        if (active) set("missing");
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);
  if (url === "missing") return <p>Missing local audio</p>;
  return url ? <audio controls src={url} preload="metadata" /> : null;
}
const kinds = ["Clip", ...Object.keys(groups)] as Exclude<
  Asset["kind"],
  "Sound"
>[];
export function AssetManager({
  sidebar,
  panel,
  lib,
  pi,
  c,
  t,
  edit,
  preview,
  use,
  visit,
}: Props) {
  const p = lib.projects[pi],
    locked = p.locks?.includes("Catalog");
  const [q, query] = useState(""),
    [kind, filter] = useState("All"),
    [scope, show] = useState("Both"),
    [view, select] = useState("Active");
  const [selected, open] = useState("");
  const [page, turn] = useState(0);
  const [saveKind, choose] = useState<(typeof kinds)[number]>("Character");
  const source = c.media ? "Clip" : saveKind;
  const uses = useMemo(() => usage(lib, pi), [lib, pi]);
  const rows = [false, true].flatMap((global) =>
    (global ? lib.global : p.assets).map((a, i) => ({
      a,
      i,
      global,
      key: `${global}:${a.id}`,
    })),
  );
  const visible = rows.filter(
    ({ a, global, key }) =>
      (scope === "Both" || scope === (global ? "Global" : "Project")) &&
      (kind === "All" || a.kind === kind) &&
      !!a.archived === (view === "Archived") &&
      (view !== "Favorites" || a.favorite) &&
      (view !== "Unused" || !uses.has(key)) &&
      matches(a, q),
  );
  function reveal(global: boolean, a: Asset) {
    turn(0);
    query("");
    filter("All");
    select("Active");
    show(global ? "Global" : "Project");
    open(`${global}:${a.id}`);
  }
  function add(a: Asset, global: boolean) {
    if (edit((l, p) => (global ? l.global : p.assets).push(a)))
      reveal(global, a);
  }
  function save(global: boolean) {
    const s = c.scene;
    const name =
      source === "Character"
        ? s.actor
        : source === "Environment"
          ? s.setting
          : source === "Prop"
            ? s.prop
            : s.title;
    add(
      { ...capture(c, source), id: id(), kind: source, name: name || source },
      global,
    );
  }
  const current = Math.max(
    0,
    Math.min(page, Math.ceil(visible.length / 40) - 1),
  );
  function artwork(a: Asset) {
    if (a.kind === "Character") {
      return preview({
        ...a,
        scene: {
          ...defaults,
          ...Object.fromEntries(groups.Character.map((k) => [k, a.scene[k]])),
          castMode: "On screen",
          action: "Idle",
          prop: "None",
          camera: "Still",
          backdrop: "Custom",
          sky: "#34435d",
          caption: false,
          fade: false,
        },
        range: undefined,
      });
    }
    if (a.kind === "Environment")
      return preview({
        ...a,
        scene: {
          ...a.scene,
          castMode: "Off screen",
          caption: false,
          partner: undefined,
          ensemble: undefined,
        },
      });
    return preview(a);
  }
  return (
    <div className="assets">
      <div className="catalog-tools">
        {!locked && !panel.busy && !p.locks?.includes("Audio") && (
          <NewSound add={(a) => add(a, false)} />
        )}
        <button
          className="accent"
          disabled={locked}
          onClick={() => {
            const name = `Character ${p.assets.filter((a) => a.kind === "Character").length + 1}`;
            add(
              {
                id: id(),
                name,
                kind: "Character",
                scene: {
                  ...defaults,
                  actor: name,
                  title: name,
                  prompt: "",
                  prop: "None",
                  action: "Idle",
                  camera: "Still",
                  castMode: "On screen",
                  glasses: "none",
                  setting: "City",
                  puppet: {
                    age: 30,
                    head: "Oval",
                    hair: "Short",
                    body: "Average",
                    beard: "None",
                    eyes: "Round",
                    brows: "Normal",
                    nose: "Button",
                    glasses: "None",
                    hat: "None",
                    outfit: "Shirt",
                    shoes: "Sneakers",
                    prop: "None",
                    personality: "Calm",
                    pants: "#35344c",
                    accent: "#ffbc56",
                    shoeColor: "#251c30",
                    height: 1,
                    stride: 1,
                    tempo: 1,
                  },
                },
              },
              false,
            );
          }}
        >
          + Build a character manually
        </button>
        {!!t.clips.length && (
          <>
            <div className="asset-actions">
              <small title={c.scene.title}>Save selected shot as</small>
              <select
                name="saveKind"
                aria-label="Save as"
                value={source}
                disabled={!!c.media}
                onChange={(e) => choose(e.target.value as typeof source)}
              >
                {kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <button disabled={locked} onClick={() => save(false)}>
                <Bookmark />
                Project
              </button>
              <button onClick={() => save(true)}>+ Global</button>
            </div>
          </>
        )}
      </div>
      {locked && <p>Project catalog locked in Memory.</p>}
      <search aria-label="Asset library">
        <label htmlFor="asset-query">Find assets</label>
        <input
          type="search"
          name="query"
          id="asset-query"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Name, tags or description"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <div className="asset-actions">
          <select
            aria-label="Library"
            name="scope"
            value={scope}
            onChange={(e) => show(e.target.value)}
          >
            {["Both", "Project", "Global"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Asset type"
            name="kind"
            value={kind}
            onChange={(e) => filter(e.target.value)}
          >
            {["All", ...kinds, "Sound"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Show assets"
            name="view"
            value={view}
            onChange={(e) => select(e.target.value)}
          >
            {["Active", "Favorites", "Unused", "Archived"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      </search>
      <small role="status">
        {visible.length} of {rows.length} assets
      </small>
      {!visible.length && (
        <p>
          {rows.length
            ? "No matches. Try another filter."
            : "Save a preset or import media to start your library."}
        </p>
      )}
      {visible.length > 40 && (
        <div>
          <button disabled={!current} onClick={() => turn(current - 1)}>
            Previous assets
          </button>{" "}
          {current + 1}/{Math.ceil(visible.length / 40)}{" "}
          <button
            disabled={(current + 1) * 40 >= visible.length}
            onClick={() => turn(current + 1)}
          >
            Next assets
          </button>
        </div>
      )}
      <div className="story-grid catalog-grid">
        {visible
          .reverse()
          .slice(current * 40, current * 40 + 40)
          .map(({ a, i, key, global }) => {
            const update = (fn: (item: Asset) => void) =>
              edit((l, p) => fn((global ? l.global : p.assets)[i]));
            const readOnly = !global && locked;
            const used = uses.get(key) ?? [];
            return (
              <article className="story-card catalog-card" key={key}>
                <button
                  className={`shot ${selected === key ? "selected" : ""}`}
                  aria-pressed={selected === key}
                  onClick={() => open(key)}
                >
                  {a.sound ? (
                    <div className="sound-art">
                      <Music />
                    </div>
                  ) : (
                    artwork(a)
                  )}
                  <span>
                    <strong>{a.name}</strong>
                    <small>
                      {global ? "Global" : "Project"} · {a.kind} · v{version(a)}
                    </small>
                  </span>
                </button>
                <div className="asset-actions">
                  <button
                    disabled={readOnly}
                    aria-label={`Favorite ${a.name}`}
                    aria-pressed={!!a.favorite}
                    onClick={() => update((b) => (b.favorite = !b.favorite))}
                  >
                    <Star fill={a.favorite ? "var(--lime)" : "none"} />
                  </button>
                  <small>{used.length} uses</small>
                  {!a.archived && (
                    <button
                      className="asset-use"
                      disabled={
                        !t.clips.length && !a.sound && a.kind !== "Clip"
                      }
                      onClick={() => use(a, global)}
                    >
                      {a.sound
                        ? "Add at playhead"
                        : a.kind === "Clip"
                          ? "Append clip"
                          : `Apply ${a.kind}`}
                    </button>
                  )}
                </div>
                {selected === key &&
                  sidebar &&
                  createPortal(
                    <ItemPanel
                      {...panel}
                      item={a}
                      key={key}
                      context={`${global ? "Global" : "Project"} · ${a.kind}`}
                      close={() => open("")}
                      update={update}
                      readOnly={readOnly || a.archived}
                      previous={(v) =>
                        v.sound ? <Listen source={v.sound.key} /> : preview(v)
                      }
                      preview={
                        a.sound ? (
                          <Listen key={a.sound.key} source={a.sound.key} />
                        ) : (
                          artwork(a)
                        )
                      }
                    >
                      <AssetAudio
                        asset={a}
                        project={p}
                        disabled={
                          readOnly ||
                          a.archived ||
                          panel.busy ||
                          p.locks?.includes("Audio")
                        }
                        update={update}
                      />
                      {a.kind === "Character" && a.scene.puppet && (
                        <CastSheet
                          key={version(a)}
                          identity={a.id}
                          scene={a.scene}
                          save={
                            readOnly || a.archived
                              ? undefined
                              : (scene) =>
                                  update((b) => {
                                    const renamed =
                                      b.scene.actor !== scene.actor;
                                    publish(b, { scene }, "Character design");
                                    if (renamed) b.name = scene.actor;
                                  })
                          }
                        />
                      )}
                      <form
                        key={JSON.stringify([a.name, a.tags, a.description])}
                        aria-label="Asset details"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const data = new FormData(e.currentTarget);
                          update((b) => {
                            publish(b, b, "Edit details");
                            b.name = String(data.get("name")).trim();
                            b.tags = [
                              ...new Set(
                                String(data.get("tags"))
                                  .split(",")
                                  .map((x) => x.trim())
                                  .filter(Boolean),
                              ),
                            ];
                            b.description = String(
                              data.get("description"),
                            ).trim();
                          });
                        }}
                      >
                        <fieldset disabled={readOnly || a.archived}>
                          <legend>Asset details</legend>
                          <label>
                            Name *
                            <input
                              name="name"
                              required
                              pattern=".*\S.*"
                              defaultValue={a.name}
                            />
                          </label>
                          <label>
                            Tags (comma-separated)
                            <input
                              name="tags"
                              defaultValue={a.tags?.join(", ")}
                            />
                          </label>
                          <label>
                            Description
                            <textarea
                              name="description"
                              defaultValue={a.description}
                            />
                          </label>
                          <button type="submit">Save details</button>
                        </fieldset>
                      </form>
                      <div className="asset-actions">
                        <button
                          disabled={readOnly}
                          onClick={() => add(fork(a, a.name + " copy"), global)}
                        >
                          Duplicate
                        </button>
                        <button
                          disabled={global && locked}
                          onClick={() => add(fork(a, a.name), !global)}
                        >
                          Copy to {global ? "project" : "global"}
                        </button>
                        <button
                          disabled={readOnly}
                          onClick={() =>
                            update((b) => (b.archived = !b.archived))
                          }
                        >
                          {a.archived ? "Unarchive" : "Archive"}
                        </button>
                      </div>
                      <h4>Versions · v{version(a)} current</h4>
                      {a.kind === "Sound" ? (
                        t.tracks?.map((track, j) => (
                          <button
                            key={j}
                            disabled={readOnly || a.archived}
                            onClick={() =>
                              update((b) =>
                                publish(b, {
                                  scene: defaults,
                                  sound: {
                                    key: track.key,
                                    volume: track.volume,
                                  },
                                }),
                              )
                            }
                          >
                            Save from track {j + 1} · {track.name}
                          </button>
                        ))
                      ) : (
                        <button
                          disabled={
                            !t.clips.length ||
                            readOnly ||
                            a.archived ||
                            (!!c.media && a.kind !== "Clip")
                          }
                          onClick={() =>
                            update((b) => publish(b, capture(c, b.kind)))
                          }
                        >
                          New version from selected shot
                        </button>
                      )}
                      <h4>Placed in · {used.length}</h4>
                      {used.map((u, j) => (
                        <button
                          className="finding"
                          key={j}
                          onClick={() => visit(u)}
                        >
                          v{u.version} · {lib.projects[u.pi].name} /{" "}
                          {lib.projects[u.pi].timelines[u.ti].name} · F{u.at} ·{" "}
                          {u.title}
                        </button>
                      ))}
                    </ItemPanel>,
                    sidebar,
                    key,
                  )}
              </article>
            );
          })}
      </div>
    </div>
  );
}
