import test from "node:test";
import assert from "node:assert/strict";
import { trace } from "../src/foley";
import { id, project, total } from "../src/model";
import { compile } from "../src/runtimeBridge";
import { sound } from "../src/engine/sound";
test("Director trace follows trimmed source ranges, camera and cut cues; baked pass replaces synthetic audio", () => {
  const t = project("Mix", true).timelines[0];
  t.clips[0].start = 200;
  t.clips[0].scene.transition = "Wipe";
  const { csv } = trace(t);
  assert.equal(csv.match(/@camera/g)?.length, total(t.clips));
  assert.match(csv, /39,s0,@transition/);
  assert.ok(!csv.includes("NaN"));
  t.tracks = [{ key: id(), name: "Foley", volume: 1, at: 0, foley: true }];
  assert.ok(!sound(compile(t)).slice(44).some(Boolean));
});
