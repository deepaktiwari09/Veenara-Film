import assert from "node:assert/strict";
import test from "node:test";
import init from "canvaskit-wasm";
import {
  spaceSchema,
  simulate3,
  sequence3,
  elevation,
  groundRay,
  flightPoint,
  lens,
  listen,
  type Space,
  type V,
} from "../src/engine/space";
import { raster3 } from "../src/engine/raster3";
import { mixSamples } from "../src/engine/spatialMix";
import { separateFold } from "../src/engine/fabric3";
import { skiaPainter } from "../src/skia";
import { paint, overlay } from "../src/engine/animation";
import { defaults, schema, clip, revise } from "../src/model";
import { reframe, spatialAudit } from "../src/spaceQA";
const s: Space = {
  camera: [{ frame: 0, eye: [0, 1, 0], look: [0, 1, 5], fov: 60 }],
  groups: [],
  shots: [],
  props: [],
  moon: [0, 1, 2],
  wind: [1, 0, 0],
  sky: "#223344",
  ground: "#334455",
  fog: "#99aacc",
  gravity: 0,
};
test("Allied formations do not fight and a ceasefire ends enemy clashes without resetting the cast", () => {
  const unit = (x: number, side: string): Space["groups"][number] => ({
    origin: [x, 0, 0],
    velocity: [x ? -2.5 : 2.5, 0, 0],
    rows: 1,
    columns: 1,
    color: "#008899",
    heading: 0,
    spacing: 1,
    standard: 1,
    start: 0,
    stop: 61,
    side,
  });
  const camp = { ...s, groups: [unit(0, "south"), unit(0.9, "south")] };
  assert.ok(!simulate3(camp, 60).events.some((e) => e.kind === "clash"));
  camp.groups[1].side = "north";
  assert.ok(
    simulate3(camp, 60).events.some((e) => e.kind === "clash" && e.frame > 30),
  );
  const scene = { ...camp, ceasefire: 30 };
  const state = simulate3(scene, 60);
  assert.deepEqual(
    state.events.filter((e) => e.kind === "clash").map((e) => e.frame),
    [0, 17],
  );
  assert.deepEqual(
    state.people.map((p) => p.id),
    [0, 1],
  );
});
test("A two-minute sequence agrees after checkpoint resume, backward seek and a camera cut", () => {
  const space = {
    ...s,
    bodies: [
      {
        origin: [0, 3, 0] as V,
        velocity: [1, 0, 2] as V,
        radius: 0.3,
        mass: 1,
        bounce: 0.7,
        color: "#ff0000",
      },
    ],
  };
  const next = sequence3(space);
  let expected = next();
  for (let i = 1; i < 1800; i++) expected = next();
  const restart = sequence3(space, 1800, structuredClone(expected));
  const mid = expected;
  for (let i = 1800; i < 3600; i++) {
    expected = next();
    if (i % 150 === 149) assert.deepEqual(expected, simulate3(space, i));
  }
  let actual = restart();
  for (let i = 1801; i < 3600; i++) actual = restart();
  assert.deepEqual(expected, actual);
  assert.deepEqual(
    simulate3({ ...space, camera: [{ ...s.camera[0], eye: [7, 8, 9] }] }, 1799),
    mid,
  );
});
test("XYZ captions leave deliberate gaps instead of leaking the script", () => {
  const scene = {
    ...defaults,
    caption: true,
    fade: false,
    space: { ...s, titles: [{ from: 20, to: 60, text: "Stand together." }] },
  };
  const seen: string[] = [];
  for (const f of [19, 20, 59, 60])
    overlay(
      {
        caption(text) {
          seen.push(text);
        },
        rect() {},
        opacity() {},
      },
      640,
      360,
      scene,
      f,
    );
  assert.deepEqual(seen, ["Stand together.", "Stand together."]);
});
test("Hill ray intersection matches walkers on the ascent, plateau, return slope and both flanks", () => {
  const hill = {
    toe: -40,
    crest: 0,
    back: 50,
    height: 20,
    halfWidth: 10,
    flank: 20,
  };
  const world = { ...s, hill };
  for (const [x, z, y] of [
    [0, -20, 10],
    [0, 10, 20],
    [0, 60, 10],
    [20, 10, 10],
    [-25, 10, 5],
    [0, -50, 0],
  ]) {
    assert.equal(elevation(world, x, z), y);
    assert.equal(groundRay(hill, [x, 70, z], 0, -1, 0), 70 - y);
  }
  assert.equal(groundRay(hill, [0, 5, -50], 0, 0, 1), 20);
  const walker = spaceSchema.parse({
    ...world,
    gravity: 9.81,
    groups: [
      {
        origin: [0, 0, -40],
        rows: 1,
        columns: 1,
        spacing: 1,
        color: "#123456",
        standard: 0,
        velocity: [0, 0, 3],
        start: 0,
        stop: 450,
        heading: 0,
      },
    ],
  });
  const climb = sequence3(walker);
  for (let f = 0; f < 450; f++) {
    const p = climb().people[0].p;
    assert.equal(p[1], elevation(walker, p[0], p[2]));
  }
});
test("An intact wall stops an army, two hits open the passage and seeking restores the wall", () => {
  const siege = spaceSchema.parse({
    ...s,
    props: [
      {
        kind: "Wall",
        at: [0, 0, 4],
        size: [9, 7, 2],
        strength: 40,
        color: "#cccccc",
      },
    ],
    groups: [
      {
        origin: [0, 0, 0],
        rows: 1,
        columns: 1,
        spacing: 1,
        color: "#aa2222",
        standard: 0,
        velocity: [0, 0, 3],
        start: 0,
        stop: 160,
        heading: 0,
      },
    ],
    dragons: [
      {
        name: "Ember",
        scale: 1,
        color: "#333344",
        wing: "#662211",
        flame: "#ff0022",
        path: [
          { frame: 0, p: [0, 8, 0] },
          { frame: 60, p: [1, 10, 1] },
          { frame: 120, p: [0, 8, 0] },
        ],
        attacks: [{ from: 60, to: 79, a: [0, 5, 3], b: [0, 5, 3], power: 20 }],
      },
    ],
  });
  assert.deepEqual(flightPoint(siege.dragons![0], 60), [1, 10, 1]);
  const first = simulate3(siege, 74);
  assert.equal(first.damage[0], 20);
  assert.ok(first.people[0].p[2] <= 2.67);
  const after = simulate3(siege, 120);
  assert.equal(after.broken[0], 75);
  assert.ok(after.people[0].p[2] > 5);
  assert.equal(simulate3(siege, 50).damage[0], undefined);
  assert.deepEqual(simulate3(siege, 120), after);
  assert.ok(simulate3({ ...siege, dragons: [] }, 120).people[0].p[2] < 3);
});
test("XYZ perspective, depth order and actual Skia upload", async () => {
  const camera = lens(s, 0, 200, 200);
  const near = camera.project([1, 1, 3]),
    far = camera.project([1, 1, 6]);
  assert.ok(Math.abs((near[0] - 100) / (far[0] - 100) - 2) < 1e-6);
  const props: Space["props"] = [
    { kind: "Block", at: [0, 0, 4], size: [2, 2, 1], color: "#ff0000" },
    { kind: "Block", at: [0, 0, 6], size: [2, 2, 1], color: "#0000ff" },
  ];
  const a = raster3({ ...s, props }, 0, 128, 128);
  assert.equal(a.depth[64 * 128 + 64], 3.5);
  assert.deepEqual(
    a.rgba,
    raster3({ ...s, props: [...props].reverse() }, 0, 128, 128).rgba,
  );
  const kit = await init(),
    surface = kit.MakeSurface(128, 128)!,
    backend = skiaPainter(kit, surface, 128, 128);
  try {
    paint(
      backend.painter,
      128,
      128,
      { ...defaults, space: { ...s, props }, caption: false, fade: false },
      0,
    );
    surface.flush();
    const image = surface.makeImageSnapshot();
    try {
      const pixel = image.readPixels(64, 64, {
        width: 1,
        height: 1,
        alphaType: kit.AlphaType.Opaque,
        colorType: kit.ColorType.RGBA_8888,
        colorSpace: kit.ColorSpace.SRGB,
      })!;
      assert.ok(pixel[0] > 150 && pixel[2] === 0);
    } finally {
      image.delete();
    }
  } finally {
    backend.close();
    surface.dispose();
  }
});
test("Bodies exchange momentum on all axes, with independent depth lanes and seek history", () => {
  const ball = (origin: V, velocity: V) => ({
    origin,
    velocity,
    bounce: 1,
    radius: 0.5,
    mass: 1,
    color: "#ffee00",
  });
  for (const axis of [0, 1, 2]) {
    const origin: V = [0, 3, 0],
      velocity: V = [0, 0, 0];
    origin[axis] -= 2;
    velocity[axis] = 6;
    const space = {
      ...s,
      bodies: [ball(origin, velocity), ball([0, 3, 0], [0, 0, 0])],
    };
    const hit = simulate3(space, 8);
    assert.ok(hit.bodies[1].v[axis] > 5.9);
    assert.equal(simulate3(space, 1).bodies[1].v[axis], 0);
    assert.deepEqual(simulate3(space, 8), hit);
  }
  const lanes = {
    ...s,
    bodies: [ball([-2, 3, 2], [6, 0, 0]), ball([0, 3, 0], [0, 0, 0])],
  };
  assert.equal(simulate3(lanes, 15).bodies[1].v[0], 0);
});
test("Pinned cloth separates non-neighbouring coincident vertices", () => {
  const cloth: V[] = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
    [2, 1, 0],
  ];
  separateFold(cloth, 3, 0.14);
  assert.deepEqual(cloth[0], [0, 0, 0]);
  assert.equal(cloth[2][2], 0.14);
});
test("Spatial cues pan relative to camera, preserve delay, and sum to the master", () => {
  const event = {
    frame: 0,
    kind: "burst" as const,
    p: [5, 1, 3] as V,
    id: 0,
    power: 1,
  };
  const a = listen(s, event),
    b = listen({ ...s, camera: [{ ...s.camera[0], look: [0, 1, -5] }] }, event);
  assert.ok(a.pan > 0 && b.pan < 0);
  const cue = { ...a, source: "test", frame: 0, bus: "Impact", rate: 1 };
  const { master, stems } = mixSamples(
    [cue, { ...cue, bus: "Flight" }],
    new Map([["test", new Float32Array(400).fill(0.1)]]),
    2,
  );
  const at = Math.round(a.delay * 48000) * 2;
  assert.ok(master.slice(0, at).every((v) => v === 0));
  assert.ok(master[at + 101] > master[at + 100]);
  assert.equal(
    master[at + 101],
    stems.get("Impact")![at + 101] + stems.get("Flight")![at + 101],
  );
});
test("Audit reframes missed impact without changing simulation or bypassing Camera lock", () => {
  const scene = spaceSchema.parse({
    ...s,
    gravity: 10,
    shots: [
      {
        at: 0,
        origin: [7, 1, 5],
        velocity: [0, -2, 0],
        power: 1,
        radius: 0.1,
        color: "#fff000",
      },
    ],
  });
  const frames = Array.from({ length: 30 }, (_, i) => i);
  const before = spatialAudit(scene, frames, 360, 640);
  assert.equal(before.impacts[0].visible, false);
  const revision = reframe(scene, 30, 360, 640);
  const after = spatialAudit(revision.space, frames, 360, 640);
  assert.equal(after.impacts[0].visible, true);
  assert.deepEqual(after.impacts[0].at, before.impacts[0].at);
  const shot = clip(schema.parse({ ...defaults, space: scene }));
  shot.locks.push("Camera");
  assert.throws(
    () => revise(shot, { space: revision.space }, "Reframe"),
    /locked/,
  );
});
