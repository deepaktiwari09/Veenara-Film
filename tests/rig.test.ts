import test from "node:test";
import assert from "node:assert/strict";
import { solve } from "../src/engine/rig";
import { pose } from "../src/engine/stage";
import { defaults } from "../src/model";
test("Two-bone IK preserves lengths for reachable, unreachable and coincident targets", () => {
  for (const target of [
    { x: 50, y: 30 },
    { x: 0, y: 0 },
    { x: 400, y: 100 },
  ]) {
    for (const sign of [-1, 1]) {
      const { elbow, wrist, clamped } = solve(
        { x: 0, y: 0 },
        target,
        68,
        78,
        sign,
      );
      assert.ok(Math.abs(Math.hypot(elbow.x, elbow.y) - 68) < 0.00001);
      assert.ok(
        Math.abs(Math.hypot(wrist.x - elbow.x, wrist.y - elbow.y) - 78) <
          0.00001,
      );
      if (target.x === 50) {
        assert.equal(clamped, false);
        assert.equal(wrist.x, 50);
      } else assert.ok(clamped);
    }
  }
});
test("An animated prop follows the solved wrist even at extension limits", () => {
  for (const frame of [0, 48, 125, 239]) {
    const p = pose(
      { ...defaults, ik: true, rightOffsetX: 120 },
      frame,
      640,
      480,
    );
    assert.equal(p.bones!.right.clamped, true);
    assert.equal(p.px, p.bones!.right.wrist.x);
    assert.equal(p.py, p.bones!.right.wrist.y - 42);
  }
});
