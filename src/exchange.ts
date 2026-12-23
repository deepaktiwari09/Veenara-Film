import { length, sizes, total, type Timeline } from "./model";
const xml = (v: string) =>
  v
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const tc = (n: number) =>
  [
    Math.floor(n / 108000),
    Math.floor(n / 1800) % 60,
    Math.floor(n / 30) % 60,
    n % 30,
  ]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const time = (value: number) => ({
  OTIO_SCHEMA: "RationalTime.1",
  value,
  rate: 30,
});
const range = (start: number, n: number) => ({
  OTIO_SCHEMA: "TimeRange.1",
  start_time: time(start),
  duration: time(n),
});
export function exchangeFiles(t: Timeline) {
  const n = total(t.clips),
    [w, h] = sizes[t.ratio];
  const rate = "<rate><timebase>30</timebase><ntsc>FALSE</ntsc></rate>";
  const video = `<samplecharacteristics>${rate}<width>${w}</width><height>${h}</height><anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio></samplecharacteristics>`;
  const audio =
    "<samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount>";
  function item(name: string, at: number, count: number, file: string) {
    return {
      OTIO_SCHEMA: "Clip.2",
      name,
      source_range: range(at, count),
      media_references: {
        DEFAULT_MEDIA: {
          OTIO_SCHEMA: "ExternalReference.1",
          target_url: file,
          available_range: range(0, n),
        },
      },
      active_media_reference_key: "DEFAULT_MEDIA",
    };
  }
  function clip(
    name: string,
    start: number,
    end: number,
    i: number,
    sound = false,
  ) {
    const path = sound ? "Master.wav" : "Picture.mov";
    return `<clipitem id="clip-${i}"><name>${xml(name)}</name><duration>${n}</duration>${rate}<start>${start}</start><end>${end}</end><in>${start}</in><out>${end}</out><file id="file-${i}"><name>${path}</name><pathurl>${path}</pathurl>${rate}<duration>${n}</duration><media>${sound ? `<audio>${audio}</audio>` : `<video>${video}</video>`}</media></file></clipitem>`;
  }
  let at = 0;
  const edl = [
    "TITLE: " + t.name.replace(/[\r\n]/g, " "),
    "FCM: NON-DROP FRAME",
    "",
  ];
  const edits = t.clips.map((c, i) => {
    const start = at,
      count = length(c),
      name = c.scene.title;
    at += count;
    const span = `${tc(start)} ${tc(at)}`;
    edl.push(
      `${String(i + 1).padStart(3, "0")}  PICTURE  V     C        ${span} ${span}`,
      "* FROM CLIP NAME: Picture.mov",
      "* " + name.replace(/[\r\n]/g, " "),
      "",
    );
    return {
      shot: item(name, start, count, "Picture.mov"),
      xml: clip(name, start, at, i + 1),
    };
  });
  const otio = {
    OTIO_SCHEMA: "Timeline.1",
    name: t.name,
    global_start_time: time(0),
    tracks: {
      OTIO_SCHEMA: "Stack.1",
      children: [
        {
          OTIO_SCHEMA: "Track.1",
          kind: "Video",
          name: "Picture",
          children: edits.map((e) => e.shot),
        },
        {
          OTIO_SCHEMA: "Track.1",
          kind: "Audio",
          name: "Mix",
          children: [item("Mix", 0, n, "Master.wav")],
        },
      ],
    },
  };
  return {
    otio: JSON.stringify(otio, null, 2),
    edl: edl.join("\r\n"),
    xml: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5"><sequence id="seq"><name>${xml(t.name)}</name><duration>${n}</duration>${rate}<media><video><format>${video}</format><track>${edits.map((e) => e.xml).join("")}</track></video><audio><track>${clip("Mix", 0, n, 0, true)}</track></audio></media></sequence></xmeml>`,
  };
}
