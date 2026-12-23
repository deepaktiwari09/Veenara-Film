import test from "node:test";
import assert from "node:assert/strict";
import { bridge } from "../src/transition";
import { defaults } from "../src/model";
const clips = [
  {
    scene: { ...defaults, transition: "Hidden" as const, bridgeFrames: 8 },
    start: 10,
    end: 38,
  },
  { scene: { ...defaults, transition: "Wipe" as const }, start: 20, end: 26 },
  { scene: defaults, start: 3, end: 70 },
];
test("Hidden cut covers both sides of a trimmed boundary and leaves room for the next wipe", () => {
  assert.equal(bridge({ clips, index: 0 }, 29), null);
  assert.equal(bridge({ clips, index: 0 }, 37)?.weight, 1);
  assert.equal(bridge({ clips, index: 1 }, 20)?.weight, 1);
  assert.equal(bridge({ clips, index: 1 }, 22)?.mode, "Hidden");
  assert.equal(bridge({ clips, index: 1 }, 23)?.mode, "Wipe");
  assert.equal(bridge({ clips, index: 1 }, 25)?.weight, 1);
});
test("Transitions skip missing and imported neighbors", () => {
  assert.equal(bridge({ clips: clips.slice(0, 1), index: 0 }, 37), null);
  assert.equal(
    bridge({ clips: [clips[0], { ...clips[1], media: {} }], index: 0 }, 37),
    null,
  );
});
