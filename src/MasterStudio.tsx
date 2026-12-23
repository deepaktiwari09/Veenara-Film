import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { flat, type Master } from "./engine/master";
import { sound } from "./engine/sound";
import { mix } from "./media";
import { total, id, type Timeline, type Track } from "./model";
export function MasterStudio({
  t,
  save,
}: {
  t: Timeline;
  save: (tracks: Track[], master?: Master) => void;
}) {
  const [tracks, set] = useState(() =>
    (t.tracks ?? []).map((a) => ({
      ...a,
      strip: a.strip ?? { ...flat, voice: !!a.cueId },
    })),
  );
  const [m, change] = useState<Master>(
    t.master ?? { target: -16, ratio: 3, threshold: -15, duck: 8 },
  );
  const [i, pick] = useState(0),
    [url, play] = useState(""),
    [status, report] = useState(""),
    [busy, lock] = useState(false);
  const a = tracks[i];
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function run(exporting: boolean) {
    lock(true);
    play("");
    report("Mixing…");
    try {
      if (total(t.clips) > 18000) throw Error("Mix up to ten minutes");
      const timeline = { ...t, tracks, master: m },
        job = id();
      async function write(index: number, data: Uint8Array) {
        const parts = [];
        for (let k = 0; k < data.length; k += 24576)
          parts.push(btoa(String.fromCharCode(...data.subarray(k, k + 24576))));
        return invoke<string>("save_stem", {
          job,
          index,
          data: parts.join(""),
        });
      }
      let levels = "";
      const bytes = await mix(
        timeline,
        sound(timeline),
        (s) =>
          (levels = `${s.lufs.toFixed(1)} LUFS · ${s.peak.toFixed(1)} dBFS`),
        exporting
          ? async (i, d) => {
              await write(i, d);
            }
          : undefined,
      );
      const folder = exporting ? await write(-1, bytes) : "";
      report(levels + " " + folder);
      play(URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })));
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset
      disabled={busy}
      onChangeCapture={() => {
        play("");
        report("");
      }}
    >
      {a && (
        <>
          <label>
            Track
            <select
              value={i}
              aria-label="Track"
              onChange={(e) => pick(+e.target.value)}
            >
              {tracks.map((v, j) => (
                <option key={j} value={j}>
                  {j + 1} · {v.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Dialogue sidechain
            <input
              type="checkbox"
              checked={a.strip.voice}
              onChange={(e) =>
                set(
                  tracks.map((b) =>
                    b === a
                      ? { ...b, strip: { ...b.strip, voice: e.target.checked } }
                      : b,
                  ),
                )
              }
            />
          </label>
          {(
            [
              ["volume", 0, 1, 0.01],
              ["pan", -1, 1, 0.05],
              ["endGain", 0, 2, 0.05],
              ["bass", -12, 12, 1],
              ["treble", -12, 12, 1],
            ] as const
          ).map(([k, min, max, step]) => {
            const value = k === "volume" ? a.volume : a.strip[k];
            return (
              <label key={k}>
                {k} · {value}
                <input
                  type="range"
                  aria-label={k}
                  min={min}
                  max={max}
                  step={step}
                  value={value}
                  onChange={(e) =>
                    set(
                      tracks.map((b) =>
                        b !== a
                          ? b
                          : k === "volume"
                            ? { ...b, volume: +e.target.value }
                            : {
                                ...b,
                                strip: { ...b.strip, [k]: +e.target.value },
                              },
                      ),
                    )
                  }
                />
              </label>
            );
          })}
        </>
      )}
      <h3>Master</h3>
      {(
        [
          ["duck", 0, 24],
          ["threshold", -40, 0],
          ["ratio", 1, 10],
          ["target", -30, -10],
        ] as const
      ).map(([k, min, max]) => (
        <label key={k}>
          {k} · {m[k]}
          <input
            aria-label={k}
            type="range"
            min={min}
            max={max}
            value={m[k]}
            onChange={(e) => change({ ...m, [k]: +e.target.value })}
          />
        </label>
      ))}
      <button onClick={() => void run(false)}>Meter mix</button>
      <button onClick={() => void run(true)}>Export stems</button>
      <p role="status" style={{ overflowWrap: "anywhere" }}>
        {status}
      </p>
      {url && <audio controls src={url} />}
      <button onClick={() => save(tracks, m)}>Apply master</button>
      <button onClick={() => save(t.tracks ?? [])}>Bypass master</button>
    </fieldset>
  );
}
