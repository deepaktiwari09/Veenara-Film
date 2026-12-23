import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/model";
import { bridge, transitionPreset, wipeRect } from "../src/transition";
test("Transition-only recall preserves lens and applies directional easing at both sides of hidden cuts", () => {
  const { clips } = project("Wipe", true).timelines[0];
  const p = transitionPreset({
    ...clips[1].scene,
    transition: "Hidden",
    bridgeFrames: 10,
    bridgeCurve: "Accelerate",
    bridgeEdge: "Right",
    zoom: 2,
  });
  assert.ok(!("zoom" in p));
  Object.assign(clips[0].scene, p);
  assert.equal(bridge({ clips, index: 0 }, clips[0].end - 6)?.weight, 0.25);
  assert.equal(bridge({ clips, index: 1 }, clips[1].start + 5)?.weight, 0.75);
  assert.deepEqual(wipeRect(p.bridgeEdge, 400, 200, 0.25), [300, 0, 100, 200]);
});
