import test from "node:test";
import assert from "node:assert/strict";
import {
  beginBuild,
  acceptStage,
  approveBuild,
  stageRequest,
  buildProgress,
} from "../src/projectBuild";
import { parseLibrary } from "../src/storage";
import { type Project } from "../src/model";

const beat = {
  title: "Gate",
  frames: 90,
  actor: "Mina",
  script: "Wait.",
  location: "Hill",
  action: "Stop at the gate.",
};
const script = {
  name: "The gate",
  brief: "A hillside meeting",
  ratio: "9:16",
  shots: [beat, { ...beat, title: "Go", frames: 120, script: "Now!" }],
};
const mina = {
  actor: "Mina",
  coat: "#aabbcc",
  hair: "#333344",
  skin: "#cc9977",
  glasses: "none",
};
const location = {
  drawings: [{ name: "Hill", art: [["oval", "#449988", 0, 200, 380, 100]] }],
};
const restore = (p: Project) =>
  parseLibrary(JSON.stringify({ projects: [p], global: [] })).projects[0];
test("Checkpoint replay keeps an approved look and scenery, and retry cannot duplicate an earlier shot", () => {
  const p = beginBuild("A hillside meeting", true);
  const planned = acceptStage(p, script, 500);
  assert.equal(planned.timelines[0].script, "Wait.\nNow!");
  assert.throws(() =>
    acceptStage(planned, { cast: [{ ...mina, actor: "Other" }] }, 500),
  );
  const proposed = restore(acceptStage(planned, { cast: [mina] }, 500));
  assert.throws(() => stageRequest(proposed), /approval/);
  assert.equal(proposed.assets.length, 0);
  const approved = approveBuild(proposed);
  assert.throws(() => acceptStage(approved, { drawings: [] }, 500));
  const ready = acceptStage(approved, location, 500);
  const partial = restore(
    acceptStage(ready, { shot: { camera: "Still" } }, 1200),
  );
  assert.match(stageRequest(partial), /Now!/);
  assert.equal(buildProgress(partial.build!).label, "Staging shot 2 of 2");
  assert.throws(() =>
    acceptStage(partial, { shot: { camera: "Still", actor: "Other" } }, 12),
  );
  assert.equal(partial.timelines[0].clips.length, 1);
  const review = restore(
    acceptStage(partial, { shot: { camera: "Push", x: 45 } }, 800),
  );
  assert.equal(review.build!.status, "waiting");
  const final = approveBuild(review);
  const [first, last] = final.timelines[0].clips;
  assert.equal(final.build, undefined);
  assert.equal(first.id, partial.timelines[0].clips[0].id);
  assert.equal(last.scene.coat, mina.coat);
  assert.equal(last.scene.frames, 120);
  assert.deepEqual(last.scene.world, first.scene.world);
  assert.equal(p.timelines[0].clips.length, 0);
});
test("Autonomous work waits for cast approval but an insert-only project can finish directly", () => {
  const a = beginBuild("A", false),
    b = beginBuild("B", false);
  assert.notEqual(a.build!.id, b.build!.id);
  const waiting = acceptStage(acceptStage(a, script, 4), { cast: [mina] }, 5);
  assert.equal(waiting.build!.stage, "approval");
  const empty = acceptStage(
    b,
    { ...script, shots: [{ ...beat, actor: null }] },
    4,
  );
  const sets = acceptStage(empty, location, 3);
  const final = acceptStage(sets, { shot: { camera: "Pull" } }, 5);
  assert.equal(final.build, undefined);
  assert.equal(final.timelines[0].clips[0].scene.castMode, "Off screen");
  assert.equal(waiting.timelines[0].clips.length, 0);
});
