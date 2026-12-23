import assert from "node:assert/strict";
import test from "node:test";
import { project } from "../src/model";
import { extend } from "../src/timing";
import { pose } from "../src/engine/stage";
import { cameraView } from "../src/engine/camera";
test("Repeated extensions preserve source poses, prop motion and pan velocity", () => {
  const t = project("Motion").timelines[0],
    c = t.clips[0];
  Object.assign(c.scene, {
    camera: "Pan",
    cameraMove: "Custom",
    moveEase: "Linear",
    controlX: 50,
    endX: 100,
    gait: "Run",
    travel: 140,
    weather: "Rain",
  });
  const sample = (f: number) => pose(c.scene, f, 720, 1280);
  const before = sample(239);
  extend(t, 0, 60);
  assert.deepEqual(sample(239), before);
  const x = (f: number) => cameraView(c.scene, sample(f)).x;
  assert.ok(Math.abs(x(240) - 2 * x(239) + x(238)) < 1e-8);
  const tail = sample(281);
  extend(t, 0, 30);
  assert.equal(c.end, 330);
  assert.deepEqual(sample(281), tail);
  assert.equal(c.scene.weather, "Rain");
  assert.equal(c.scene.sourceSpan, 240);
});
