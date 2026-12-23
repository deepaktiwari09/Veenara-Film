import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/model";
import { bounds, moved } from "../src/engine/stage";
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
