import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/model";
import { trace } from "../src/foley";
test("Sub-frame floor strikes drive material cues, respecting trims and environment overrides", () => {
  const t = project("Drop").timelines[0],
    c = t.clips[0];
  Object.assign(c.scene, {
    simulation: "Release",
    throwY: 850,
    throwX: 0,
    prop: "Flask",
    machinery: "Gears",
  });
  t.director = {
    seed: 1,
    muted: [],
    performers: [],
    surface: "wood",
    bed: "cave",
  };
  const before = trace(t);
  assert.match(before.csv, /machine0/);
  assert.equal(before.reactions[0].material, "glass+wood");
  assert.equal(before.reactions[0].sound, "bounce");
  c.start = 1;
  assert.equal(trace(t).reactions[0].frame, before.reactions[0].frame - 1);
  t.director.impacts = false;
  assert.deepEqual(trace(t).reactions, []);
});
