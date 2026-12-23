import test from "node:test";
import assert from "node:assert/strict";
import { defaults, sizes } from "../src/model";
import { chooseShot, compose } from "../src/engine/director";
import { pose, bounds } from "../src/engine/stage";
test("Auto selects subject by cue priority and falls back without a prop", () => {
  const scene = {
    ...defaults,
    direction: "Auto" as const,
    attention: "Prop" as const,
  };
  assert.equal(chooseShot(scene), "Insert");
  assert.equal(chooseShot({ ...scene, stimulus: "Threat" }), "Reaction");
  assert.equal(chooseShot({ ...scene, interaction: "Pass" }), "Two shot");
  assert.equal(
    chooseShot({ ...scene, direction: "Insert", prop: "None" }),
    "Reaction",
  );
});
test("Gaze creates lead space and both performers fit every output ratio", () => {
  for (const [w, h] of Object.values(sizes)) {
    const s = { ...defaults, direction: "Reaction" as const };
    assert.ok(bounds({ ...s, attention: "Left" }, 0, w, h, "Actor").x > w / 2);
    assert.ok(bounds({ ...s, attention: "Right" }, 0, w, h, "Actor").x < w / 2);
    const pair = {
      ...defaults,
      direction: "Auto" as const,
      interaction: "Pass" as const,
    };
    const p = pose(pair, 15, w, h),
      v = compose(pair, p);
    const left = w / 2 + (p.x - v.x) * v.z,
      right = left + p.interaction!.distance * p.scale * v.z;
    assert.ok(left > w * 0.11 && right < w * 0.89);
  }
});
