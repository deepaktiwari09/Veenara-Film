import assert from "node:assert/strict";
import test from "node:test";
import init from "canvaskit-wasm";
import {
  spaceSchema,
  simulate3,
  lens,
  listen,
  type Space,
  type V,
} from "../src/engine/space";
import { raster3 } from "../src/engine/raster3";
import { mixSamples } from "../src/engine/spatialMix";
import { separateFold } from "../src/engine/fabric3";
import { skiaPainter } from "../src/skia";
import { paint } from "../src/engine/animation";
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
