import test from "node:test";
import assert from "node:assert/strict";
import { animationQA } from "../src/animationQA";
import { project } from "../src/model";
test("Motion review separates camera pan, detached grip, gait slip and missing contacts", () => {
  const t = project("QA").timelines[0],
    c = t.clips[0];
  c.scene.camera = "Pan";
  assert.equal(animationQA(t).findings.length, 0);
  c.scene.propX = 110;
  c.scene.gait = "Run";
  const flags = animationQA(t).findings.map((f) => f.code);
  assert.ok(flags.includes("grip") && flags.includes("foot-slide"));
  c.scene.interaction = "Pass";
  c.scene.cue = 45;
  c.end = 30;
  assert.ok(animationQA(t).findings.some((f) => f.code === "missed-contact"));
  c.end = 120;
  assert.ok(!animationQA(t).findings.some((f) => f.code === "missed-contact"));
});
