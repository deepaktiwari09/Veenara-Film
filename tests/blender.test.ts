import test from "node:test";
import assert from "node:assert/strict";
import { exchange, returnCamera } from "../src/blender";
import { project } from "../src/model";
test("Blender camera exchange conserves stage center, roll and orthographic span across aspect ratios", () => {
  const c = project("Shot").timelines[0].clips[0];
  Object.assign(c.scene, {
    camera: "Still",
    cameraX: 80,
    cameraY: -70,
    roll: 15,
    zoom: 1.3,
  });
  for (const ratio of ["9:16", "16:9"] as const) {
    const p = returnCamera(exchange(c, ratio, 3)[0], ratio);
    assert.equal(p.cameraX, 80);
    assert.equal(p.cameraY, -70);
    assert.ok(Math.abs(p.zoom! - 1.3) < 1e-6 && Math.abs(p.roll! - 15) < 1e-6);
  }
  assert.throws(() => exchange(c, "16:9", 0));
});
