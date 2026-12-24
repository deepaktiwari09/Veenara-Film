import test from "node:test";
import assert from "node:assert/strict";
import {
  project,
  defaults,
  id,
  revise,
  placeAsset,
  type Asset,
} from "../src/model";
import { pack, unpack } from "../src/pack";
import {
  applyItem,
  restoreItem,
  itemRequest,
  parseItemReply,
} from "../src/itemEdits";
import { version, fork } from "../src/assets";
const turn = {
  request: "Secret shot request",
  reply: "Done",
  at: 1,
  result: "Applied",
};
test("Clip-specific conversations and undo survive reorder, pack, redo and branching", async () => {
  const p = project("Revisions", true);
  const [first, second] = p.timelines[0].clips;
  first.conversation = [turn];
  revise(first, { actorScale: 1.3 }, "Scale");
  revise(first, { title: "New" }, "Title");
  revise(second, { title: "Independent" }, "Edit");
  restoreItem(first, "undo");
  restoreItem(first, "undo");
  assert.equal(first.scene.actorScale, defaults.actorScale);
  assert.equal(second.scene.title, "Independent");
  p.timelines[0].clips.reverse();
  const restored = await unpack(await pack(p));
  const [other, , target] = restored.timelines[0].clips;
  assert.match(itemRequest(target, "again", ""), /Secret shot request/);
  assert.doesNotMatch(itemRequest(other, "again", ""), /Secret shot request/);
  restoreItem(target, "redo");
  assert.equal(target.scene.actorScale, 1.3);
  revise(target, { title: "Different" }, "Branch");
  assert.throws(() => restoreItem(target, "redo"));
  target.locks = ["Story"];
  assert.throws(() => restoreItem(target, "undo"), /locked/);
});
test("Asset undo publishes independent snapshots, metadata and actor edits without changing placements", async () => {
  const p = project("Assets");
  const a: Asset = {
    id: id(),
    kind: "Character",
    scene: defaults,
    name: "Original",
    conversation: [turn],
  };
  p.assets.push(a);
  applyItem(
    a,
    parseItemReply({
      message: "Fine",
      details: { name: "Updated" },
      patch: { coat: "#ffeedd" },
    }),
    "change coat",
  );
  placeAsset(p.timelines[0], 0, a, false, 0, 0, "Place");
  restoreItem(a, "undo");
  assert.equal(a.name, "Original");
  assert.equal(a.scene.coat, defaults.coat);
  assert.equal(version(a), 3);
  assert.equal(p.timelines[0].clips[0].scene.coat, "#ffeedd");
  const [copy] = (await unpack(await pack(p))).assets;
  restoreItem(copy, "redo");
  assert.equal(copy.name, "Updated");
  assert.equal(copy.conversation![0].reply, "Done");
  assert.equal(fork(copy, "New").conversation, undefined);
  assert.throws(() =>
    applyItem(copy, { message: "No", patch: { script: "No" } }, "Wrong scope"),
  );
  assert.throws(() => parseItemReply({ message: "No", tools: [] }));
});
