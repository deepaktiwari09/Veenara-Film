import test from "node:test";
import assert from "node:assert/strict";
import { curve, evaluate, identity } from "../src/engine/curves";
import { compile } from "../src/runtimeBridge";
import { project, split } from "../src/model";
test("Source-based curves interpolate and survive blade edits without changing phase", () => {
  const t = project("Curve").timelines[0];
  const keys = [
    { ...identity, mode: "Ease in" as const },
    { ...identity, at: 60, x: 100, opacity: 0, rotation: 360 },
  ];
  t.clips[0].keys = keys;
  split(t.clips, 30);
  const right = compile(t).clips[1];
  assert.equal(evaluate(right.keys, right.start).x, 25);
  assert.equal(evaluate(keys, 30).rotation, 90);
  assert.equal(evaluate(keys, 30).opacity, 0.75);
  assert.equal(evaluate(keys, 85).opacity, 0);
  assert.equal(curve.safeParse([...keys, keys[0]]).success, false);
});
