import { test } from "node:test";
import assert from "node:assert/strict";
import { acting } from "../src/engine/behavior";
import { defaults, project } from "../src/model";
import { direct } from "../src/ActingStudio";
test("Personality changes response and gaze follows the actual prop", () => {
  const s = {
    ...defaults,
    attention: "Prop" as const,
    stimulus: "Threat" as const,
    reactionFrame: 25,
  };
  assert.equal(acting(s, 22).mood, s.mood);
  assert.equal(acting({ ...s, personality: "Bold" }, 40).mood, "Angry");
  assert.equal(acting({ ...s, personality: "Cautious" }, 40).mood, "Shocked");
  assert.equal(acting(s, 80).mood, s.mood);
  assert.ok(acting({ ...s, propX: -240 }, 40).x < 0);
});
test("Matching across a project preserves local cues and locked performances", () => {
  const p = project("A", true),
    [a, b, c] = p.timelines[0].clips;
  b.scene.stimulus = "Praise";
  c.locks = ["Performance"];
  direct(p, a, { personality: "Bold", stimulus: "Threat" }, true);
  assert.equal(b.scene.personality, "Bold");
  assert.equal(b.scene.stimulus, "Praise");
  assert.equal(c.scene.personality, undefined);
});
