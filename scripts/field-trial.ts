// Optional stress project; no sample scenes or media are installed into a library.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { blankProject, clip, defaults, id, schema } from "../src/model";
import { pack, inspectPack } from "../src/pack";
import { raster3 } from "../src/engine/raster3";
import {
  spaceSchema,
  simulate3,
  noise,
  type Space,
  type V,
} from "../src/engine/space";
import { spatialCues, mixSamples } from "../src/engine/spatialMix";
import { blockedImpact, spatialAudit, reframe } from "../src/spaceQA";
const dir = process.argv[2],
  mode = process.argv[3] ?? "check";
if (!dir) throw Error("Pass output directory, then check, frames or mix");
mkdirSync(dir, { recursive: true });
const frames = 360;
const camera = (frame: number, eye: V, look: V, fov = 56) => ({
  frame,
  eye,
  look,
  fov,
});
const world: Space = {
  sky: "#111736",
  ground: "#504357",
  fog: "#747ca1",
  moon: [0.08, 0.26, 1],
  gravity: 9.81,
  wind: [2, 0, 1],
  groups: [0, 1].map((i) => ({
    origin: [0, 0, i ? 12 : -12],
    velocity: [0, 0, i ? -2.6 : 2.6],
    rows: 12,
    columns: 15,
    spacing: 1.43,
    heading: i ? 180 : 0,
    color: i ? "#d13c32" : "#218f9f",
    standard: 13,
    start: 12,
    stop: 191,
  })),
  props: [],
  shots: [],
  camera: [
    camera(0, [0.55, 1.54, 8.25], [0, 1.32, 12], 49),
    camera(28, [0.96, 1.4, 6.5], [0, 1.48, 10.6], 53),
    camera(87, [15, 16, -9], [0, 0.4, 1], 62),
    camera(130, [7, 5.8, -4], [0, 1, 0], 62),
    camera(166, [1, 6.8, -7], [-2, 1, 1], 63),
    camera(208, [-8, 6.5, -5], [-3, 1, 0], 58),
    camera(255, [-16, 4.8, 1], [-9, 1.6, 0], 55),
    camera(299, [-12, 8, 9], [-3, 1, 0], 55),
    camera(359, [3, 14, 23], [0, 1, -1], 58),
  ],
};
for (const side of [-1, 1]) {
  world.props.push({
    kind: "Gate",
    at: [0, 0, side * 33],
    size: [12, 6, 1.2],
    color: "#b14b32",
  });
  for (let j = 0; j < 12; j++) {
    world.props.push({
      kind: "Beacon",
      at: [side * 11.9, 0, j * 4.2 - 23],
      size: [0.17, 1.45, 0.17],
      color: "#ff9323",
    });
    world.props.push({
      kind: "Tent",
      at: [side * (14 + noise(j) * 3), 0, j * 5 - 29],
      size: [4, 2.7, 4],
      color: j % 2 ? "#c68356" : "#ac916f",
    });
  }
  for (let i = 0; i < 94; i++)
    world.props.push({
      kind: "Pine",
      at: [side * (20 + noise(i) * 24), 0, noise(i + 133) * 88 - 44],
      size: [3, 5 + noise(i + 96) * 9, 3],
      color: i % 2 ? "#162c40" : "#1c3647",
    });
}
for (const [at, x, z, vx, vz, speed, power] of [
  [57, 8, 16, -3, -9, 5, 8],
  [84, -9, -17, 4, 12, 4, 9],
  [114, -12, 13, 7, -8, 5, 9],
  [151, 9, 14, -9, -9, 4, 12],
  [194, 5, -14, -9, 10, 4, 12],
  [226, -10, 16, 6, -10, 5, 11],
  [252, 12, -12, -7, 7, 4, 15],
  [266, -12, -15, 7, 10, 4, 16],
  [273, 6, 16, -5, -10, 4, 13],
]) {
  world.shots.push({
    at,
    origin: [x, 4, z],
    velocity: [vx, speed, vz],
    power,
    radius: 0.19,
    color: "#ff7324",
  });
}
spaceSchema.parse(world);
const review = reframe(world, frames, 360, 640);
console.log(review.message);
world.camera = review.space.camera;
spaceSchema.parse(world);
if (mode === "audit") {
  const result = spatialAudit(
    world,
    Array.from({ length: frames }, (_, i) => i),
    360,
    640,
  );
  console.log(result);
  console.log(
    "Blocked",
    result.impacts
      .filter((e) => blockedImpact(world, e.f, e.at, 9 / 16))
      .map((e) => e.f),
  );
  writeFileSync(join(dir, "audit.json"), JSON.stringify(result, null, 2));
  process.exit(0);
}
const project = blankProject("Ember Pass", "9:16"),
  timeline = project.timelines[0];
timeline.clips = [
  clip(
    schema.parse({
      ...defaults,
      space: world,
      frames,
      actor: "Formation",
      title: "Ember Pass",
      script: "Two formations charge through a torchlit pass. A volley breaks the front line as the camera rises above the clash.",
      prompt: "Follow the red formation, reveal the opposing ranks, then track the impacts through the pass.",
      setting: "Forest",
      caption: false,
      fade: false,
      volume: 0,
      castMode: "Off screen",
      prop: "None",
    }),
  ),
];
timeline.name = "Charge · XYZ stress trial";
writeFileSync(join(dir, "world.json"), JSON.stringify(world, null, 2));
if (mode === "mix") {
  const cues = spatialCues(world, frames);
  for (const frame of [0, 157, 263])
    cues.push({
      frame,
      source: "Storm - Rolling Thunder",
      bus: "Sky",
      pan: frame === 157 ? 0.3 : -0.25,
      gain: 0.34,
      delay: 0,
      rate: 1,
    });
  for (const frame of [28, 100, 280])
    cues.push({
      frame,
      source: "Whoosh 4",
      bus: "Flight",
      pan: frame === 100 ? -0.5 : 0.4,
      gain: 0.55,
      delay: 0,
      rate: 1,
    });
  const sources = new Map<string, Float32Array>();
  for (const name of new Set(cues.map((c) => c.source))) {
    const raw = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        join(process.argv[4], name + ".wav"),
        "-ar",
        "48000",
        "-ac",
        "1",
        "-f",
        "f32le",
        "-",
      ],
      { maxBuffer: 8000000 },
    );
    sources.set(
      name,
      new Float32Array(
        raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
      ),
    );
  }
  const { master, stems } = mixSamples(cues, sources, frames);
  const files = new Map<string, Blob>();
  timeline.tracks = [];
  for (const [name, bus] of [...stems, ["Master", master] as const]) {
    const file = join(dir, name + ".wav");
    execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-y",
        "-f",
        "f32le",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-i",
        "-",
        "-c:a",
        "pcm_s16le",
        file,
      ],
      { input: Buffer.from(bus.buffer) },
    );
    if (name === "Master") continue;
    const key = id();
    files.set(key, new Blob([readFileSync(file)], { type: "audio/wav" }));
    timeline.tracks.push({ key, name: `XYZ · ${name}.wav`, at: 0, volume: 1 });
  }
  const blob = await pack(project, async (key) => files.get(key));
  const check = await inspectPack(blob);
  console.log({
    files: check.entries.length,
    cues: cues.length,
    contacts: cues.filter((c) => c.bus === "Contact").length,
  });
  writeFileSync(
    join(dir, "Ember-Pass.vagent"),
    Buffer.from(await blob.arrayBuffer()),
  );
  writeFileSync(join(dir, "cues.json"), JSON.stringify(cues, null, 2));
} else {
  const W = mode === "frames" ? 1080 : 360,
    H = (W * 16) / 9;
  const start = performance.now();
  let clashes = 0,
    maxAir = 0;
  for (let f = 0; f < frames; f++) {
    if (mode === "frames" && f < Number(process.argv[4] ?? 0)) continue;
    const state = simulate3(world, f);
    for (const e of state.events)
      if (e.frame === f) {
        if (e.kind === "burst")
          console.log(
            "burst",
            f,
            e.p.map((n) => n.toFixed(2)),
          );
        if (e.kind === "clash") clashes++;
      }
    for (const a of state.people) maxAir = Math.max(maxAir, a.p[1]);
    if (
      mode !== "frames" &&
      ![
        0, 28, 55, 87, 110, 130, 147, 166, 184, 208, 230, 255, 278, 299, 320,
        339, 359,
      ].includes(f)
    )
      continue;
    const { rgba } = raster3(world, f, W, H);
    const target = join(dir, `${String(f).padStart(3, "0")}.rgba`);
    writeFileSync(target, rgba);
    if (mode !== "frames")
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        `${W}x${H}`,
        "-i",
        target,
        "-frames:v",
        "1",
        target + ".png",
      ]);
  }
  console.log({ clashes, maxAir, ms: performance.now() - start });
}
