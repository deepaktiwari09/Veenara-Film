import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/model";
import { bounds, moved } from "../src/engine/stage";
import { pose } from "../src/engine/stage";
import { cameraView } from "../src/engine/camera";
test("Custom paths honor start, handle and endpoint, with reversible zoom", () => {
  const s = {
    ...defaults,
    cameraMove: "Custom" as const,
    camera: "Still" as const,
    frames: 101,
    endZoom: 2,
    controlY: -120,
    endRoll: 20,
  };
  const sample = (f: number) => cameraView(s, pose(s, f, 800, 600));
  assert.equal(sample(0).x, 0);
  assert.equal(sample(50).y, -60);
  assert.equal(sample(100).x, 160);
  assert.equal(sample(100).z, 2 * sample(0).z);
  assert.equal(sample(100).angle, Math.PI / 9);
});
test("Tracking centers the moving target and orbit returns to its starting projection", () => {
  const s = {
    ...defaults,
    cameraMove: "Track prop" as const,
    travel: 200,
    frames: 101,
    camera: "Still" as const,
  };
  for (const f of [0, 34, 100])
    assert.equal(bounds(s, f, 640, 480, "Prop").x, 320);
  const orbit = { ...s, cameraMove: "Orbit" as const };
  const view = (f: number) => cameraView(orbit, pose(orbit, f, 640, 480));
  assert.ok(Math.abs(view(100).x - view(0).x) < 1e-6);
  assert.ok(view(25).parallax > 100);
});
test("Roll rotates stage projection and dragging inverts it", () => {
  const s = { ...defaults, roll: 90, x: 32, y: 0, cameraX: 10 };
  const box = bounds(s, 0, 600, 600, "Actor");
  assert.ok(Math.abs(box.y - 300 + 10 * box.units) < 0.001);
  assert.deepEqual(moved(s, "Actor", 10, 0), { x: 32, y: -10 });
});
test("Object framing centers moving props and focal length scales their projection", () => {
  const s = { ...defaults, framing: "Object" as const, roll: 35 };
  for (const f of [0, 34, 87]) {
    const a = bounds(s, f, 800, 600, "Prop");
    assert.equal(a.x, 400);
    assert.equal(a.y, 300);
    assert.equal(
      bounds({ ...s, focalLength: 100 }, f, 800, 600, "Prop").width,
      2 * a.width,
    );
  }
});
