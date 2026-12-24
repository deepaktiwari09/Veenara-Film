import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { serialize, deserialize } from "node:v8";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { createHash } from "node:crypto";
import {
  spaceSchema,
  sequence3,
  noise,
  lens,
  len,
  sub,
  add,
  type Space,
  type V,
} from "../src/engine/space";
import { raster3 } from "../src/engine/raster3";
import { spatialCues, mixSamples, type Cue3 } from "../src/engine/spatialMix";
import { blankProject, clip, defaults, id, schema } from "../src/model";
import { pack, inspectPack } from "../src/pack";
import { wave } from "../src/engine/sound";
import { ashCrown, siegeSound } from "./ash-crown";
const siege = process.env.STUDIO_TRIAL === "siege";
const name = siege ? "Ash Crown" : "Three Fords",
  slug = name.replace(" ", "-");
const dir = process.argv[2],
  mode = process.argv[3],
  N = siege ? 9000 : 3600,
  chunk = 150;
mkdirSync(dir, { recursive: true });
const file = (s: string) => join(dir, s);
function fords() {
  const w: Space = {
    groups: [],
    shots: [],
    camera: [],
    titles: [],
    props: [],
    gravity: 9.81,
    wind: [2, 0, 1],
    moon: [0.13, 0.23, 1],
    sky: "#15264b",
    fog: "#9eacc5",
    ground: "#48564d",
    horizon: 225,
    ceasefire: 3270,
    river: {
      z: 0,
      width: 17,
      crossings: [
        [-38, 26],
        [0, 26],
        [38, 26],
      ],
    },
  };
  const title = (a: number, b: number, text: string, speaker?: string) =>
    w.titles!.push({ from: a * 30, to: b * 30, text, speaker });
  title(0, 4, "THREE FORDS    /    THE BORDER AT DAWN");
  title(4, 7, "SOUTH CAMP    /    COMMANDER ARIN");
  title(7, 11, "See those lights behind us?", "Arin");
  title(11, 15, "My daughter keeps one burning in our window.", "Arin");
  title(15, 19, "Every one of you has a light to come home to.", "Arin");
  title(19, 23, "Hold the line. Bring each other back.", "Arin");
  title(23, 26, "NORTH CAMP    /    COMMANDER VEDA");
  title(26, 30, "Last winter, this river took our bridge.", "Veda");
  title(30, 34, "You rebuilt it. One plank at a time.", "Veda");
  title(34, 38, "Today we stand on it. Shoulder to shoulder.", "Veda");
  title(38, 41, "When the flags rise, we move together!", "Veda");
  title(41, 44, "WEST FORD    /    CAPTAIN KAVI");
  title(45, 48, "EAST FORD    /    CAPTAIN NOOR");
  title(51, 54, "THE SOUTH ROAD");
  title(61, 64, "NORTH PINE PASS");
  title(74, 77, "THE THREE CROSSINGS");
  title(86, 89, "WEST FORD");
  title(94, 97, "EAST FORD");
  title(103, 106, "Raise white! Let them carry their wounded.", "Arin");
  title(106, 109, "I see it. Send our answer.", "Veda");
  title(110, 114, "Lower your spears.", "Veda");
  title(116, 120, "By dusk, all three crossings had fallen silent.");
  for (const side of [1, -1]) {
    const color = side === 1 ? "#168faa" : "#d64032",
      heading = side === 1 ? 0 : 180;
    for (const lane of [0, -1, 1]) {
      const x = 38 * lane,
        start =
          1500 +
          (lane === 0 ? 0 : lane === -1 ? 55 : 110) +
          (side < 0 ? 15 : 0);
      const base = {
        side: side === 1 ? "South" : "North",
        color,
        heading,
        start,
        spacing: 1.42,
      };
      const leader = side === 1 ? "Arin" : "Veda";
      w.groups.push({
        ...base,
        origin: [x, 0, -side * 72],
        rows: 12,
        columns: 16,
        standard: 31,
        velocity: [0, 0, side * 2.4],
        stop: start + 967,
      });
      w.groups.push({
        ...base,
        origin: [x - 11.7, 0, -side * 67],
        rows: 1,
        columns: 1,
        role: "Signal",
        name:
          lane === -1 && side === 1
            ? "Kavi"
            : lane === 1 && side === -1
              ? "Noor"
              : base.side + " " + lane,
        standard: 1,
        velocity: [0, 0, side * 2.4],
        stop: start + 755,
        signals: [
          lane === -1 ? 1230 : lane === 1 ? 1350 : 1440,
          1910 + lane * 67,
          2230,
          3270 + lane * 12,
        ],
      });
      if (lane === 0)
        w.groups.push({
          ...base,
          origin: [0, 0, -side * 65],
          role: "Commander",
          name: leader,
          rows: 1,
          columns: 1,
          standard: 0,
          velocity: [side * 0.45, 0, side * 2.1],
          stop: start + 720,
          addressUntil: 1410,
          signals: [side === 1 ? 584 : 1140, 1440, side === 1 ? 3090 : 3180],
        });
    }
    const prop = (
      kind: Space["props"][number]["kind"],
      at: V,
      size: V,
      color: string,
    ) => w.props.push({ kind, at, size, color });
    for (const x of [-38, 0, 38]) {
      prop("Gate", [x, 0, side * 97], [24, 8, 1.4], color);
      for (let j = -3; j <= 3; j++)
        prop(
          "Tent",
          [x + j * 5, 0, side * 92],
          [4.6, 3.7, 5],
          j % 2 ? "#c98752" : "#dec197",
        );
      for (const dx of [-14.5, 14.5]) {
        prop("Beacon", [x + dx, 0, side * 69], [0.28, 2.8, 0.28], "#ffbb55");
        prop("Block", [x + dx, 0, side * 10], [2.7, 5.3, 2.7], "#4a4050");
        prop("Block", [x + dx, 5.3, side * 10], [3.5, 0.72, 3.5], color);
        prop("Beacon", [x + dx, 6, side * 10], [0.21, 1.2, 0.21], "#ffbb55");
        for (let z = 25; z <= 59; z += 6)
          prop(
            "Pine",
            [x + dx, 0, side * z],
            [3, 4 + noise(z + x) * 7, 3],
            "#163849",
          );
      }
    }
    for (const dx of [-1, 1])
      prop("Beacon", [dx * 3.8, 0, side * 64], [0.18, 1.55, 0.18], "#ffbb55");
    for (let i = 0; i < 92; i++)
      prop(
        "Pine",
        [side * (57 + noise(i) * 28), 0, noise(i + 1) * 220 - 110],
        [5, 6 + noise(i + 80) * 15, 5],
        "#1b3943",
      );
  }
  for (let i = 0; i < 42; i++) {
    const lane = i < 13 ? 0 : i < 25 ? -38 : i < 33 ? 38 : 0,
      side = i % 2 ? 1 : -1;
    w.shots.push({
      at: 2300 + i * 19,
      origin: [lane + noise(i) * 16 - 8, 4, side * 24],
      velocity: [noise(i + 88) * 4 - 2, 6, -side * 16],
      power: 8 + noise(i + 7) * 7,
      radius: 0.19,
      color: "#ff9423",
    });
  }
  function take(
    a: number,
    b: number,
    eye: V,
    look: V,
    end: V,
    target: V = look,
    fov = 50,
  ) {
    w.camera.push(
      { frame: a * 30, eye, look, fov },
      { frame: b * 30 - 1, eye: end, look: target, fov },
    );
  }
  take(0, 4, [72, 59, -43], [0, 0, 0], [48, 36, -20], [0, 0, -21], 62);
  for (const s of [1, -1]) {
    const t = s === 1 ? 4 : 23;
    take(
      t,
      t + 3,
      [9 * s, 7, -58 * s],
      [0, 1, -73 * s],
      [4 * s, 4, -60 * s],
      [0, 1, -70 * s],
      56,
    );
    take(
      t + 3,
      t + 7,
      [-1.5 * s, 1.48, -68.6 * s],
      [0, 1.43, -65 * s],
      [0.46 * s, 1.65, -67.58 * s],
      [0, 1.56, -65 * s],
      46,
    );
    take(
      t + 7,
      t + 11,
      [0.9 * s, 2.38, -65.95 * s],
      [0, 1.36, -76 * s],
      [4 * s, 3.6, -67 * s],
      [0, 1.52, -78 * s],
      52,
    );
    take(
      t + 11,
      t + 15,
      [2.1 * s, 1.42, -68 * s],
      [0, 1.38, -65 * s],
      [-0.6 * s, 1.56, -68 * s],
      [0, 1.45, -65 * s],
      45,
    );
    take(
      t + 15,
      s === 1 ? 23 : 41,
      [-0.25 * s, 1.23, -68.5 * s],
      [0, 1.46, -65 * s],
      [-1.5 * s, 1.08, -69.6 * s],
      [0, 1.54, -65 * s],
      46,
    );
  }
  take(41, 45, [-54, 2, -61], [-49, 2, -67], [-47, 2, -62], [-49, 2, -67]);
  take(45, 48, [30, 2, 61], [26.7, 2, 67], [23, 2, 62], [26.7, 2, 67]);
  take(48, 51, [9, 6, -59], [-6, 1, -69], [-1, 4, -55], [-5, 2, -68]);
  take(51, 56, [0, 2.3, -57], [0, 1.3, -65], [3, 4, -46], [2, 1, -56], 55);
  take(56, 61, [-71, 30, -26], [-25, 0, -63], [-21, 20, -22], [0, 0, -55], 58);
  take(61, 66, [-4, 4, 33], [0, 1, 48], [4, 2.8, 22], [0, 1, 36], 52);
  take(66, 70, [51, 9, 10], [38, 1, 38], [26, 8, 8], [38, 1, 33], 58);
  take(70, 74, [-50, 6, -14], [-38, 1, -31], [-29, 4, -9], [-38, 1, -21]);
  take(74, 78, [0, 76, -30], [0, 0, 0], [23, 58, -14], [0, 0, 0], 63);
  take(78, 82, [14, 12, -3], [0, 1, 0], [8, 9, 7], [0, 1, 0], 62);
  take(82, 86, [-10, 5, -6], [0, 1, 0], [-6, 4, 4], [0, 1, 0], 58);
  take(86, 90, [-49, 10, 7], [-38, 1, 0], [-42, 8, -6], [-38, 1, 0], 63);
  take(90, 94, [-26, 5, 1], [-38, 1, 0], [-30, 4, -3], [-38, 1, 0], 56);
  take(94, 99, [52, 13, -3], [38, 1, 0], [34, 10, 9], [38, 1, 0], 62);
  take(99, 103, [21, 30, 19], [0, 0, 0], [1, 13, 9], [0, 1, 0], 65);
  for (const s of [1, -1]) {
    const t = s === 1 ? 103 : 106;
    take(
      t,
      t + 3,
      [10.5 * s, 3.62, -9.2 * s],
      [9.94 * s, 1.62, -12.36 * s],
      [9.85 * s, 3.12, -9.65 * s],
      [9.94 * s, 1.62, -12.36 * s],
      42,
    );
  }
  take(
    109,
    113,
    [-16, 3.6, -4],
    [-11, 2, -6.6],
    [-14, 4.5, -2],
    [-11, 2, -6.6],
    55,
  );
  take(113, 116, [22, 3.4, 3], [26, 2, 6.6], [24, 4.6, 2], [26, 2, 6.6], 58);
  take(116, 120, [10, 32, 10], [0, 0, 0], [13, 85, 36], [0, 0, 0], 62);
  return w;
}
const w = siege ? ashCrown() : fords();
spaceSchema.parse(w);
const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
if (mode === "mix") {
  const bank = process.argv[4];
  if (!bank) throw Error("Specify the folder containing local effects");
  const cues: Cue3[] = JSON.parse(readFileSync(file("events.json"), "utf8"));
  for (const cue of cues) {
    if (cue.bus === "Impact") cue.gain *= 0.7;
    if (cue.bus === "March") cue.gain *= 1.55;
  }
  function sound(
    frame: number,
    source: string,
    bus: string,
    gain: number,
    pan: number,
    rate = 1,
  ) {
    cues.push({ frame, source, bus, gain, pan, rate, delay: 0 });
  }
  if (siege) siegeSound(w, sound, cues);
  else {
    for (let f = 0; f < N; f += 182)
      sound(
        f,
        "Crickets",
        "Valley",
        f < 1500 || f > 3200 ? 0.15 : 0.06,
        0.15 * Math.sin(f),
        0.9 + noise(f) * 0.14,
      );
    for (const f of [
      0, 181, 417, 674, 924, 1197, 1445, 1570, 1740, 1980, 2170, 2300, 2590,
      2830, 3120, 3360,
    ])
      sound(
        f,
        "Storm - Rolling Thunder",
        "Valley",
        0.37,
        noise(f) - 0.5,
        0.79 + noise(f + 1) * 0.28,
      );
    for (const f of [1228, 1348, 1439, 1909, 2228, 3269, 3280, 3390])
      sound(f, "Whoosh 3", "Signals", 0.36, noise(f) - 0.5, 0.7);
    for (const f of [
      116, 689, 1526, 1675, 1978, 2214, 2457, 2576, 2817, 2969, 3479,
    ])
      sound(f, "Whoosh 4", "Signals", 0.44, noise(f) - 0.5, 0.85);
    for (const f of [1229, 1350, 1440, 3270, 3298])
      sound(f, "Bell Ring", "Signals", 0.58, noise(f) - 0.5, 0.73);
    for (const f of [570, 1136, 1474, 3087, 3179, 3301])
      sound(f, "Metal Pipe Falling", "Contact", 0.29, noise(f) - 0.5, 0.85);
  }
  const samples = new Map<string, Float32Array>();
  for (const name of new Set(cues.map((c) => c.source))) {
    const bytes = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        join(bank, name + ".wav"),
        "-ar",
        "48000",
        "-ac",
        "1",
        "-f",
        "f32le",
        "-",
      ],
      { maxBuffer: 16000000 },
    );
    samples.set(
      name,
      new Float32Array(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      ),
    );
  }
  const { master, stems } = mixSamples(cues, samples, N);
  const p = blankProject(name, "16:9"),
    t = p.timelines[0];
  t.name = siege ? "Siege of High Tor" : "The border at dawn";
  t.script = w
    .titles!.map((q) => `${q.from / 30}s ${q.speaker ?? "Location"}: ${q.text}`)
    .join("\n");
  t.clips = [
    clip(
      schema.parse({
        ...defaults,
        space: w,
        frames: N,
        title: name,
        script: t.script,
        prompt: siege
          ? "Hold the hill until the last bell."
          : "Two camps, six standards, three crossings and one ceasefire.",
        actor: siege ? "High Tor" : "Border companies",
        caption: true,
        fade: false,
        volume: 0,
        castMode: "Off screen",
        setting: "Forest",
        prop: "None",
      }),
    ),
  ];
  const files = new Map<string, Blob>();
  t.tracks = [];
  for (const [bus, values] of [...stems, ["Master", master] as const]) {
    const bytes = wave(N * 1600),
      pcm = new Int16Array(bytes.buffer, 44);
    for (let i = 0; i < values.length; i++)
      pcm[i] = Math.round(values[i] * 32767);
    if (bus === "Master") {
      writeFileSync(file("Master.wav"), bytes);
      continue;
    }
    const key = id();
    files.set(key, new Blob([bytes], { type: "audio/wav" }));
    t.tracks.push({ key, name: `XYZ · ${bus}.wav`, at: 0, volume: 1 });
  }
  const blob = await pack(p, async (key) => files.get(key)),
    restored = await inspectPack(blob);
  writeFileSync(file(slug + ".vagent"), Buffer.from(await blob.arrayBuffer()));
  writeFileSync(file("mix.json"), JSON.stringify(cues, null, 2));
  const stamp = (frame: number) =>
    new Date((frame * 1000) / 30).toISOString().slice(11, 23).replace(".", ",");
  writeFileSync(
    file(slug + ".srt"),
    w
      .titles!.map(
        (q, i) => `${i + 1}\n${stamp(q.from)} --> ${stamp(q.to)}\n${q.text}\n`,
      )
      .join("\n"),
  );
  writeFileSync(file("shots.txt"), t.script);
  console.log({
    stems: restored.entries.length,
    cues: cues.length,
    bytes: blob.size,
  });
} else if (mode === "plan") {
  writeFileSync(file("world.json"), JSON.stringify(w, null, 2));
  const advance = sequence3(w),
    checks: string[] = [],
    hits: number[] = [],
    close: number[] = [],
    blocked: number[] = [];
  let clashes = 0,
    fallenPairs = 0,
    overlaps = 0,
    drift = 0,
    nearest = Infinity;
  const trace: unknown[] = [];
  const cues = spatialCues(w, N, (f) => {
    const state = advance(),
      cam = lens(w, f, 640, 360);
    if (siege && f % 30 === 0) {
      const dead = state.people.filter((a) => w.groups[a.group].undead);
      trace.push({
        sec: f / 30,
        broken: state.broken,
        inside: dead.filter((a) => a.p[2] > 8).length,
        keep: dead.filter((a) => a.p[2] > 42).length,
        front: dead[0].p,
        actors: state.people
          .filter((a) => w.groups[a.group].name)
          .map((a) => [w.groups[a.group].name, ...a.p]),
      });
    }
    if ((f + 1) % chunk === 0) {
      writeFileSync(file(`${f + 1}.state`), serialize(state));
      checks.push(hash(state));
    }
    let near = Infinity;
    for (const [i, a] of state.people.entries()) {
      if (i !== a.id || !Number.isFinite(len(a.p))) drift++;
      near = Math.min(near, len(sub(cam.eye, add(a.p, [0, 1.7, 0]))));
    }
    nearest = Math.min(near, nearest);
    if (near < 1.1) close.push(f);
    if (siege || f >= 2250) {
      const sorted = state.people.slice().sort((a, b) => a.p[0] - b.p[0]);
      for (let i = 1; i < sorted.length; i++)
        for (
          let j = i - 1;
          j >= 0 && sorted[i].p[0] - sorted[j].p[0] < 0.65;
          j--
        )
          if (len(sub(sorted[i].p, sorted[j].p)) < 0.65) {
            if (
              [sorted[i], sorted[j]].some(
                (a) =>
                  f >= (w.groups[a.group].fallAt ?? Infinity) + (a.id % 34),
              )
            )
              fallenPairs++;
            else overlaps++;
          }
    }
    for (const e of state.events)
      if (e.frame === f) {
        if (e.kind === "clash") clashes++;
        if (e.kind === "burst") {
          hits.push(f);
          const [x, y, z] = cam.project(e.p);
          if (x < 0 || y < 0 || x > 640 || y > 360 || z < 0) blocked.push(f);
        }
      }
    return state;
  });
  const audit = {
    count: w.groups.reduce((n, g) => n + g.columns * g.rows, 0),
    clashes,
    fallenPairs,
    overlaps,
    drift,
    nearest,
    close,
    hits,
    blocked,
  };
  console.log(audit);
  if (siege) writeFileSync(file("trace.json"), JSON.stringify(trace));
  writeFileSync(file("qa.json"), JSON.stringify({ ...audit, checks }, null, 2));
  writeFileSync(file("events.json"), JSON.stringify(cues));
} else {
  const { checks } = JSON.parse(readFileSync(file("qa.json"), "utf8"));
  const job = async (index: number, check: boolean) => {
    const start = index * chunk,
      advance = sequence3(
        w,
        start,
        start ? deserialize(readFileSync(file(`${start}.state`))) : undefined,
      );
    const width = check ? 384 : 1280,
      height = (width * 9) / 16;
    const enc = check
      ? null
      : spawn(
          "ffmpeg",
          [
            "-v",
            "error",
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgba",
            "-s",
            `${width}x${height}`,
            "-r",
            "30",
            "-i",
            "-",
            "-threads",
            "2",
            "-c:v",
            "libx264",
            "-crf",
            "14",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            file(`${index}.mp4`),
          ],
          { stdio: ["pipe", "inherit", "inherit"] },
        );
    const done = enc && once(enc, "close");
    for (let f = start; f < start + chunk; f++) {
      const state = advance();
      if (f === start + chunk - 1 && hash(state) !== checks[index])
        throw Error("Continuity " + f);
      if (check && f % 60 !== 30) continue;
      const { rgba } = raster3(w, f, width, height, state);
      if (enc) {
        if (!enc.stdin.write(rgba)) await once(enc.stdin, "drain");
      } else
        writeFileSync(
          file(`sample${String(Math.floor(f / 60)).padStart(2, "0")}.rgba`),
          rgba,
        );
    }
    if (enc) {
      enc.stdin.end();
      if ((await done!)![0]) throw Error("Encoder");
    }
  };
  if (mode === "part") await job(Number(process.argv[4]), false);
  else if (mode === "check")
    for (let j = Number(process.argv[4] ?? 0); j < N / chunk; j++)
      await job(j, true);
  else if (mode === "render") {
    const list = process.argv.slice(4).length
      ? process.argv.slice(4).map(Number)
      : Array.from({ length: N / chunk }, (_, i) => i);
    await Promise.all(
      Array.from({ length: 10 }, async () => {
        while (list.length) {
          const j = list.shift()!;
          const child = spawn(
            process.execPath,
            ["--import", "tsx", process.argv[1], dir, "part", String(j)],
            { stdio: "inherit" },
          );
          if ((await once(child, "close"))[0]) throw Error("Part " + j);
          console.log("Verified", j);
        }
      }),
    );
  }
}
