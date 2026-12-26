import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { total, type Timeline, type Track } from "./model";
import { storeTrack } from "./media";
import {
  alignStem,
  resolve,
  review,
  reportSchema,
  visitSchema,
  worldSchema,
  takeSchema,
  type Visit,
  type World,
  type Take,
} from "./worldLink";
import "./worldPicker.css";
type Head = Pick<Visit, "hash" | "id" | "revision" | "name">;
type Props = {
  timeline: Timeline;
  frame: number;
  locked: boolean;
  audioLocked: boolean;
  save: (visits: Visit[], tracks: Track[]) => boolean;
};
export function WorldPicker({
  timeline: t,
  frame,
  locked,
  audioLocked,
  save,
}: Props) {
  const visits = t.worldVisits ?? [];
  const [heads, list] = useState<Head[]>([]),
    [pin, pick] = useState<Head>();
  const [data, load] = useState<{ world: World; take?: Take }>();
  const [error, fail] = useState(""),
    [status, tell] = useState("Discovering saved worlds…"),
    [busy, wait] = useState(false);
  const [location, select] = useState(""),
    [day, date] = useState(0),
    [tick, seek] = useState(0),
    [sim, simulate] = useState(false);
  const [at, start] = useState(frame),
    [label, title] = useState("Visit 1"),
    [audio, link] = useState(false);
  const [request, write] = useState(
    t.script ||
      t.clips
        .map((c) => c.scene.script)
        .filter(Boolean)
        .join("\n"),
  );
  async function open(h: Head, v?: Visit) {
    wait(true);
    fail("");
    tell("Checking revision…");
    load(undefined);
    pick(h);
    link(false);
    try {
      const raw = await invoke<{ world: unknown; take: unknown }>(
        "world_snapshot",
        { id: h.id, hash: h.hash },
      );
      const world = worldSchema.parse(raw.world),
        d = world.details;
      if (world.revision !== h.revision || world.id !== h.id)
        throw Error("Pinned identity mismatch");
      const take = takeSchema.safeParse(raw.take);
      const places = d.atlas?.places ?? [];
      resolve(world, 0, 0, false);
      load({ world, take: take.success ? take.data : undefined });
      select(v?.location ?? d.simulation?.crossing ?? places[0]?.id ?? "");
      date(v?.day ?? d.simulation?.day ?? 0);
      seek(v?.tick ?? 0);
      simulate(v?.continuity === "Simulation");
      start(v?.at ?? frame);
      title(v?.label ?? `Visit ${visits.length + 1}`);
      write(
        v?.request ??
          (t.script ||
            t.clips
              .map((c) => c.scene.script)
              .filter(Boolean)
              .join("\n")),
      );
      tell(
        v
          ? "Pinned revision loaded. Changes create another visit."
          : "Read-only · latest saved revision",
      );
    } catch (e) {
      fail(String(e));
      tell("");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    invoke<Head[]>("world_heads").then(
      (rows) => {
        list(rows);
        const active =
          visits
            .filter((v) => v.at <= frame)
            .sort((a, b) => a.at - b.at)
            .at(-1) ?? visits[0];
        if (active) void open(active, active);
        else if (rows.length) void open(rows[0]);
        else tell("Save a world with an atlas in Veenara Worlds first.");
      },
      (e) => {
        fail(String(e));
        tell("");
      },
    );
  }, []);
  const d = data?.world.details,
    plan = d?.simulation;
  const area = data ? resolve(data.world, day, tick, sim).area : [];
  const selected = area.find((p) => p.id === location);
  const name = (id: string) => area.find((p) => p.id === id)?.name ?? id;
  const flags =
    data && selected ? review(data.world, area, location, request) : [];
  const h = d?.history,
    year = h ? Math.floor(day / h.days) : 0;
  const duration = total(t.clips);
  async function add() {
    if (!pin || !selected || !data) return;
    wait(true);
    fail("");
    tell("");
    try {
      const v = visitSchema.parse({
        ...pin,
        version: 1,
        location,
        place: selected.name,
        day,
        at,
        tick: sim ? tick : 0,
        continuity: sim ? "Simulation" : "History",
        request,
        label,
        audio: [],
      });
      const tracks: Track[] = [];
      if (audio && data.take) {
        const project = data.take.id;
        for (const c of data.take.clips) {
          const s = c.worldSource;
          if (at * 1600 + s.path.arrival >= duration * 1600)
            throw Error(
              "Source starts outside the timeline. Extend the sequence or move the visit earlier.",
            );
          const bytes = await invoke<ArrayBuffer>("world_audio", {
            id: pin.id,
            revision: pin.revision,
            project,
            asset: c.asset,
          });
          const stem = alignStem(bytes, c.start, s.pad, s.path.arrival);
          const file = new File(
            [stem.bytes],
            `${v.label} · ${s.profile.source} · ${name(s.profile.place)}.wav`,
            { type: "audio/wav" },
          );
          tracks.push({
            ...(await storeTrack(file, at + stem.frame)),
            volume: 1,
          });
          v.audio.push({
            project,
            asset: c.asset,
            sha256: s.sha256,
            arrival: s.path.arrival,
            source: s.profile.place,
          });
        }
      }
      if (!save([...visits, v], tracks))
        throw Error("Timeline changed or locked. Reopen Worlds.");
      tell(`Pinned ${v.label} · ${tracks.length} tracks added`);
      title(`Visit ${visits.length + 2}`);
      link(false);
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="world-picker">
      <p role="status">{status}</p>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        <div className="world-choices">
          <label>
            Saved world
            <select
              name="savedWorld"
              value={pin?.hash ?? ""}
              onChange={(e) => {
                const row = heads.find((h) => h.hash === e.target.value);
                if (row) void open(row);
              }}
            >
              {pin && !heads.some((h) => h.hash === pin.hash) && (
                <option value={pin.hash}>{pin.name} · pinned</option>
              )}
              {heads.map((h) => (
                <option key={h.hash} value={h.hash}>
                  {h.name} · {h.revision.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
          {d && (
            <>
              <label>
                Location
                <select
                  name="location"
                  value={location}
                  onChange={(e) => select(e.target.value)}
                >
                  {area.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.kind}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Continuity
                <select
                  name="continuity"
                  value={sim ? "Simulation" : "History"}
                  onChange={(e) => {
                    const s = e.target.value === "Simulation";
                    simulate(s);
                    if (s && plan) date(plan.day);
                  }}
                >
                  <option>History</option>
                  {plan && <option>Simulation</option>}
                </select>
              </label>
              <label>
                World day
                <input
                  name="day"
                  type="number"
                  disabled={sim}
                  value={day}
                  onChange={(e) => date(+e.target.value)}
                />
              </label>
              {sim && (
                <label>
                  Scenario tick · 0.1 s
                  <input
                    name="tick"
                    type="number"
                    min={0}
                    max={6000}
                    value={tick}
                    onChange={(e) => seek(+e.target.value)}
                  />
                </label>
              )}
            </>
          )}
        </div>
        {d && !selected && <p>Save a location in Atlas to use this world.</p>}
        {selected && d && (
          <div className="world-columns">
            <div>
              <h3>
                {selected.name} · {selected.status}
              </h3>
              <p>
                {selected.reason}{" "}
                {h &&
                  ` · ${h.calendar} ${h.epoch + year} / ${day - year * h.days + 1}`}
              </p>
              <label>
                Script excerpt or proposed action
                <textarea
                  rows={4}
                  name="request"
                  value={request}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <small>
                Use [[name]] or [[ID]] for explicit references. This review
                checks names and crossing availability; it does not rewrite the
                script.
              </small>
              {t.script && request !== t.script && (
                <button onClick={() => write(t.script)}>
                  Check current timeline script
                </button>
              )}
              <div className="world-flags" role="status">
                {flags.length
                  ? flags.map((f, i) => <p key={i}>{f}</p>)
                  : "No matching conflict detected."}
                {flags.length > 0 &&
                  h?.facts
                    .filter(
                      (f) =>
                        f.subject === location &&
                        ["Built", "Repaired"].includes(f.kind) &&
                        f.certainty === "Confirmed",
                    )
                    .map((f) => (
                      <button
                        key={f.id}
                        onClick={() => {
                          simulate(false);
                          date(f.day);
                        }}
                      >
                        Review day {f.day} · {f.title}
                      </button>
                    ))}
              </div>
              <div className="world-choices">
                <label>
                  Visit label
                  <input
                    name="visit"
                    value={label}
                    onChange={(e) => title(e.target.value)}
                  />
                </label>
                <label>
                  Film frame · 30 fps
                  <input
                    type="number"
                    min={0}
                    max={17999}
                    name="at"
                    value={at}
                    onChange={(e) => start(+e.target.value)}
                  />
                </label>
              </div>
              {data?.take ? (
                <label>
                  <input
                    type="checkbox"
                    disabled={audioLocked || !duration}
                    checked={audio}
                    onChange={(e) => link(e.target.checked)}
                  />{" "}
                  Add original Sound take · {data.take.clips.length} tracks · 48
                  kHz
                </label>
              ) : (
                <p>For audio, send this exact revision to Sound in Worlds.</p>
              )}
              {audio &&
                data?.take?.clips.some(
                  (c) =>
                    at * 1600 + c.worldSource.path.arrival + 192000 >
                    duration * 1600,
                ) && (
                  <p>
                    Track tails beyond the sequence end will be trimmed on
                    playback.
                  </p>
                )}
              <button
                className="accent"
                disabled={
                  locked ||
                  !label.trim() ||
                  !Number.isInteger(at) ||
                  at < 0 ||
                  at >= Math.max(1, duration)
                }
                onClick={add}
              >
                Pin visit
              </button>
              {locked && <small>Environment or sequence locked.</small>}
            </div>
            <section aria-label="World context">
              <h3>Director’s context</h3>
              <p>
                {selected.x.toFixed(2)} east · {selected.y.toFixed(2)} north ·{" "}
                {selected.elevation.toFixed(2)} up (m)
              </p>
              <details open>
                <summary>History · {name(location)}</summary>
                {h?.facts
                  .filter((f) => f.subject === location)
                  .sort((a, b) => a.day - b.day)
                  .map((f) => (
                    <p key={f.id}>
                      Day {f.day}
                      {f.day > day ? " (later)" : ""} · {f.title} ·{" "}
                      {f.certainty} · {f.source}
                    </p>
                  ))}
              </details>
              <details>
                <summary>Atlas and offscreen routes · {area.length}</summary>
                {area.map((p) => (
                  <p key={p.id}>
                    {p.name} · {p.kind} · {p.status} · {p.x.toFixed(2)},{" "}
                    {p.y.toFixed(2)} m · {p.angle}°{" "}
                    {p.binding && `· ${p.binding.pin}`}{" "}
                    {p.points.length > 0 &&
                      `· local path ${p.points.map((pt) => pt.join(",")).join(" → ")}`}
                  </p>
                ))}
                {sim &&
                  plan?.traffic.map((v, i) => (
                    <p key={i}>
                      {v.name} ·{" "}
                      {name(v.independent ? plan.other : plan.crossing)} ·
                      scheduled {v.arrival / 10} s
                    </p>
                  ))}
              </details>
              <details>
                <summary>People and local rules</summary>
                {d.society?.members.map((m) => {
                  const home = d.society?.entries
                    .filter(
                      (e) =>
                        e.owner === m.id &&
                        e.kind === "Move" &&
                        e.day <= day &&
                        (e.until === null || e.until > day),
                    )
                    .sort((a, b) => b.day - a.day)[0];
                  return (
                    <p key={m.id}>
                      {m.name} · {home ? name(home.place) : "Location unknown"}
                    </p>
                  );
                })}
                {d.laws?.conditions.map((c, i) => (
                  <p key={i}>
                    {name(c.node.replace(/^place:/, ""))} · {c.key}: {c.value}{" "}
                    {c.unit}
                  </p>
                ))}
              </details>
              <details open>
                <summary>
                  Acoustics · listener{" "}
                  {name(d.acoustics?.listener ?? "not set")}
                </summary>
                {d.acoustics?.profiles.map((p) => (
                  <p key={p.place}>
                    {name(p.place)} · {p.source} · {p.boundary} / {p.surface} ·
                    sample {p.start}
                  </p>
                ))}
              </details>
              <small>
                Revision {pin?.revision} · {pin?.hash}
              </small>
            </section>
          </div>
        )}
        <h3>Timeline visits · {visits.length}</h3>
        {visits.map((v, i) => (
          <div key={`${v.hash}:${i}:${v.label}`}>
            <div className="world-row">
              <button onClick={() => open(v, v)}>
                {v.label} · {v.place} · {v.continuity} · day {v.day} · frame{" "}
                {v.at}
              </button>
              <small>{v.audio.length} linked stems</small>
              <button
                disabled={locked || !!v.changes?.length}
                onClick={() =>
                  save(
                    visits.filter((_, j) => i !== j),
                    [],
                  )
                }
              >
                Unpin · keep tracks
              </button>
            </div>
            <details className="change-report">
              <summary>
                World Change Report · {v.label} · {v.changes?.length ?? 0}
              </summary>
              <p>
                Only lasting events at {v.place} belong here. Worlds reviews
                each saved proposal. Camera moves, takes and rendering choices
                stay in Film.
              </p>
              {v.changes?.map((r) => (
                <p key={r.id}>
                  Proposed · Day {r.day} · {r.kind} · {r.title} ·{" "}
                  {r.id.slice(0, 8)}
                </p>
              ))}
              <ChangeForm
                visit={v}
                locked={locked}
                submit={(change) => {
                  const next = visits.map((row, j) =>
                    j === i
                      ? visitSchema.parse({
                          ...row,
                          changes: [...(row.changes ?? []), change],
                        })
                      : row,
                  );
                  if (!save(next, []))
                    throw Error("Could not save. Reopen this timeline.");
                  tell(
                    "Proposal added. After Film saves, review it in Worlds → Series continuity.",
                  );
                }}
              />
            </details>
          </div>
        ))}
      </fieldset>
    </div>
  );
}

function ChangeForm({
  visit,
  locked,
  submit,
}: {
  visit: Visit;
  locked: boolean;
  submit: (r: NonNullable<Visit["changes"]>[number]) => void;
}) {
  const [kind, choose] = useState("Damaged"),
    [error, fail] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget,
          f = new FormData(form);
        try {
          const day = Number(f.get("day"));
          if (day < visit.day) throw Error("Choose the visit day or later.");
          submit(
            reportSchema.parse({
              id: crypto.randomUUID(),
              day,
              title: f.get("title"),
              kind,
              ferry:
                kind === "Ferry"
                  ? {
                      vessel: f.get("vessel"),
                      crew: f.get("crew"),
                      setup: Number(f.get("setup")),
                      capacity: Number(f.get("capacity")),
                    }
                  : undefined,
            }),
          );
          form.reset();
          choose("Damaged");
          fail("");
        } catch (e) {
          fail(String(e));
        }
      }}
    >
      <div className="world-choices">
        <label>
          Durable event
          <select
            name="kind"
            value={kind}
            onChange={(e) => choose(e.target.value)}
          >
            {["Built", "Damaged", "Repaired", "Retired", "Use", "Ferry"].map(
              (k) => (
                <option key={k}>{k}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Effective day
          <input
            required
            type="number"
            min={visit.day}
            max={2147483647}
            defaultValue={visit.day}
            name="day"
          />
        </label>
        <label>
          What changed?
          <input required maxLength={200} pattern=".*\S.*" name="title" />
        </label>
      </div>
      {kind === "Ferry" && (
        <div className="world-choices">
          <label>
            Vessel
            <input name="vessel" required maxLength={60} />
          </label>
          <label>
            Crew
            <input name="crew" required maxLength={60} />
          </label>
          <label>
            Setup days
            <input type="number" min={2} max={365000} name="setup" required />
          </label>
          <label>
            Trips per day
            <input
              type="number"
              min={1}
              max={1000000}
              name="capacity"
              required
            />
          </label>
        </div>
      )}
      <button className="accent" disabled={locked}>
        Propose in Worlds
      </button>
      <span role="alert">{error}</span>
    </form>
  );
}
