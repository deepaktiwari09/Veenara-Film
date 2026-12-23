import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/model";
import { adapt } from "../src/reframe";
test("Adaptations preserve timing, camera locks, sound and independent editing", () => {
  const t = project("Wide", true).timelines[0];
  t.clips[0].scene.flight = "Rise";
  t.clips[1].locks = ["Camera"];
  t.tracks = [{ name: "voice", key: "local", at: 24, volume: 0.8 }];
  const copy = adapt(t, "9:16", "Auto", false, "Portrait");
  assert.equal(copy.clips[0].scene.flight, "Off");
  assert.equal(t.clips[0].scene.flight, "Rise");
  assert.notEqual(copy.clips[0].id, t.clips[0].id);
  assert.deepEqual(copy.clips[1].scene, t.clips[1].scene);
  assert.deepEqual(copy.tracks, t.tracks);
  copy.tracks![0].volume = 0;
  assert.equal(t.tracks[0].volume, 0.8);
  assert.deepEqual(
    copy.clips.map((c) => [c.start, c.end]),
    t.clips.map((c) => [c.start, c.end]),
  );
});
test("Vertical and horizontal editions use different look room; project camera locks override automatic composition", () => {
  const t = project("Portrait", true).timelines[0];
  const render = (ratio: "9:16" | "16:9", locked = false) =>
    adapt(t, ratio, "Auto", locked, ratio).clips[0].scene;
  assert.ok(render("9:16").lookRoom! < render("16:9").lookRoom!);
  assert.deepEqual(render("9:16", true), t.clips[0].scene);
});
