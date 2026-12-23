import { useEffect, useState } from "react";
import { decode, source, storeTrack } from "./media";
import { score, direction, detect, type Song, type Direction } from "./music";
import type { Project, Timeline, Track } from "./model";
export function MusicStudio({
  p,
  t,
  frame,
  save,
}: {
  p: Project;
  t: Timeline;
  frame: number;
  save: (songs: Song[], track?: Track) => void;
}) {
  const [songs, set] = useState(p.music ?? []),
    [i, pick] = useState(0),
    [mood, change] = useState<Direction>("Follow scene"),
    [tempo, bpm] = useState(108),
    [url, play] = useState(""),
    [error, report] = useState(""),
    [loading, busy] = useState(false),
    [beat, choose] = useState(0);
  const song = songs[i],
    at = frame - Math.round((song?.beats[beat] ?? 0) / 1600);
  useEffect(() => {
    let active = true,
      uri = "";
    play("");
    if (song)
      void source(song.key)
        .then((file) => {
          if (active) {
            uri = URL.createObjectURL(file);
            play(uri);
          }
        })
        .catch((e) => report(String(e)));
    return () => {
      active = false;
      if (uri) URL.revokeObjectURL(uri);
    };
  }, [song]);
  async function add(make: () => File) {
    busy(true);
    report("");
    try {
      const file = make(),
        buffer = await decode(file);
      const analysis = detect(buffer.getChannelData(0));
      const { key, name } = await storeTrack(file, 0);
      set([...songs, { key, name, ...analysis }]);
      pick(songs.length);
      choose(0);
    } catch (e) {
      report(String(e));
    } finally {
      busy(false);
    }
  }
  return (
    <fieldset disabled={loading}>
      <label>
        Import music
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void add(() => f);
            e.target.value = "";
          }}
        />
      </label>
      <label>
        Direction
        <select
          aria-label="Direction"
          value={mood}
          onChange={(e) => change(direction.parse(e.target.value))}
        >
          {direction.options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Tempo · {tempo} BPM
        <input
          type="range"
          min={60}
          max={180}
          value={tempo}
          onChange={(e) => bpm(+e.target.value)}
        />
      </label>
      <button
        onClick={() =>
          void add(
            () =>
              new File([score(t, mood, tempo)], `${mood} · ${tempo}.wav`, {
                type: "audio/wav",
              }),
          )
        }
      >
        Compose score
      </button>
      <p role="status">
        {error ||
          (loading ? "Analyzing…" : `${songs.length} in project library`)}
      </p>
      {song && (
        <>
          <label>
            Music library
            <select
              aria-label="Music library"
              value={i}
              onChange={(e) => {
                pick(+e.target.value);
                choose(0);
              }}
            >
              {songs.map((s, j) => (
                <option key={s.key} value={j}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {url && <audio controls src={url} />}
          <p>
            {song.beats.length} onsets ·{" "}
            {song.bpm
              ? `Estimated ${song.bpm} BPM`
              : "No steady tempo detected"}
          </p>
          <label>
            Align onset to F{frame}
            <select value={beat} onChange={(e) => choose(+e.target.value)}>
              {song.beats.map((b, j) => (
                <option key={b} value={j}>
                  #{j + 1} · {(b / 48000).toFixed(2)} s
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={at < 0}
            onClick={() =>
              save(songs, { key: song.key, name: song.name, at, volume: 0.5 })
            }
          >
            {at < 0 ? "Move playhead later" : `Place at F${at}`}
          </button>
          <button
            onClick={() => {
              set(songs.filter((a) => a !== song));
              pick(0);
              choose(0);
            }}
          >
            Remove from library
          </button>
        </>
      )}
      <button onClick={() => save(songs)}>Save library</button>
    </fieldset>
  );
}
