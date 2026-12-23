import test from "node:test";
import assert from "node:assert/strict";
import { entrance, graphic } from "../src/engine/graphics";
import { project } from "../src/model";
import { compile, importScene } from "../src/runtimeBridge";
test("Graphics enter and exit within their ranges and survive scene round trips", async () => {
  const g = graphic.parse({
    kind: "Callout",
    motion: "Slide",
    at: 15,
    frames: 40,
    text: "शहर",
    subtitle: "City",
    ink: "#eeeeee",
    accent: "#339900",
    panel: "#000000",
    x: 45,
    y: 50,
    targetX: 60,
    targetY: 10,
    size: 5,
  });
  assert.equal(entrance(g, 14), null);
  assert.ok(entrance(g, 15)!.shift > 0.5);
  assert.equal(entrance(g, 30)!.alpha, 1);
  assert.equal(entrance(g, 55), null);
  const t = project("Titles").timelines[0];
  t.graphics = [g];
  assert.deepEqual(
    (await importScene(compile(t), async () => {})).timelines[0].graphics,
    [g],
  );
});
