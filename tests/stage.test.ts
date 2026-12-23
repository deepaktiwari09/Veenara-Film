import { test } from "node:test";
import assert from "node:assert/strict";
import { moved, bounds } from "../src/engine/stage";
import { defaults, revise, clip, sizes } from "../src/model";
import { compile } from "../src/runtimeBridge";

test("Stage drag stays under the pointer across zoom, camera motion, parent scale and resolution", () => {
  for (const [w, h] of Object.values(sizes)) {
    const s = {
      ...defaults,
      camera: "Pan" as const,
      actorScale: 1.4,
      zoom: 1.3,
    };
    for (const target of ["Actor", "Prop"] as const) {
      const a = bounds(s, 107, w, h, target);
      const b = bounds(
        { ...s, ...moved(s, target, 15, -6) },
        107,
        w,
        h,
        target,
      );
      assert.ok(Math.abs(b.x - a.x - 15 * a.units) < 0.001);
      assert.ok(Math.abs(b.y - a.y + 6 * a.units) < 0.001);
    }
  }
});
test("Stage changes respect locks, save one revision and survive runtime export", () => {
  const c = clip(defaults);
  c.locks = ["Prop"];
  assert.throws(
    () => revise(c, moved(defaults, "Prop", 10, 0), "drag"),
    /locked/,
  );
  revise(c, moved(defaults, "Actor", -200, 20), "drag");
  assert.equal(c.versions.length, 1);
  const scene = compile({
    clips: [c],
    name: "stage",
    script: "",
    ratio: "16:9",
  }).clips[0].scene;
  assert.equal(scene.x, -100);
  assert.equal(scene.y, 20);
});
