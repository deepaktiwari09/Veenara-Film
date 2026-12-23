import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/model";
import { opening } from "../src/engine/props";
import { bounds } from "../src/engine/stage";
test("Part actions run from a precise source cue and reverse", () => {
  const s = { ...defaults, hingeFrame: 23, actuation: "Open" as const };
  assert.equal(opening(s, 22), 0);
  assert.equal(opening(s, 32), 0.5);
  assert.equal(opening(s, 41), 1);
  assert.equal(opening({ ...s, actuation: "Close" }, 41), 0);
});
test("World anchor stays in place while the actor runs past", () => {
  const s = {
    ...defaults,
    attachment: "World" as const,
    camera: "Still" as const,
    gait: "Run" as const,
    travel: 200,
  };
  const a = bounds(s, 0, 800, 600, "Prop"),
    b = bounds(s, 90, 800, 600, "Prop");
  assert.ok(Math.abs(a.x - b.x) < 0.0001 && Math.abs(a.y - b.y) < 0.0001);
});
