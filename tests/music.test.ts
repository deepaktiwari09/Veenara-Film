import test from "node:test";
import assert from "node:assert/strict";
import { score, detect } from "../src/music";
import { project } from "../src/model";
test("Music onsets and adaptive phrasing follow tempo, cuts and direction", () => {
  const x = new Float32Array(96000);
  for (let i = 0; i < 4; i++) x.fill(0.5, i * 24000, i * 24000 + 1000);
  assert.deepEqual(detect(x), { beats: [0, 24000, 48000, 72000], bpm: 120 });
  const t = project("Beats").timelines[0];
  const fast = new Float32Array(96000);
  for (let i = 0; i < 7; i++) fast.fill(0.5, i * 14400, i * 14400 + 960);
  assert.equal(detect(fast).bpm, 100);
  t.clips[0].end = 30;
  t.clips[0].scene.mood = "Happy";
  const a = score(t, "Follow scene", 120);
  assert.equal(a.length, 192044);
  const joy = score(t, "Joy", 120),
    dark = score(t, "Suspense", 120);
  assert.deepEqual(a, joy);
  assert.ok(a.some((v, i) => v !== dark[i]));
});
