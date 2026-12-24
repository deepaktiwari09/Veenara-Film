import test from "node:test";
import assert from "node:assert/strict";
import { parseLibrary } from "../src/storage";
import { destination } from "../src/setup";
import { blankProject } from "../src/model";
import { pack, unpack } from "../src/pack";

test("Empty libraries and zero-shot projects survive reopening and packing", async () => {
  const initial = parseLibrary('{"global":[],"projects":[]}');
  const p = blankProject("Blank");
  initial.projects.push(p);
  const saved = parseLibrary(JSON.stringify(initial)).projects[0];
  assert.equal(destination(saved, '{"timeline":0,"frame":50}').frame, 0);
  assert.deepEqual((await unpack(await pack(saved))).timelines[0].clips, []);
});
