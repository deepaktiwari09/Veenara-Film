import test from "node:test";
import assert from "node:assert/strict";
import {
  commitDraft,
  currentLines,
  parseLines,
  formatLines,
} from "../src/writing";
import { project } from "../src/model";
import { librarySchema } from "../src/pack";
import { enforce } from "../src/creative";
test("Script versions preserve manual edits, language and author notes outside spoken text", () => {
  const p = project("Bay"),
    t = p.timelines[0];
  t.script = "A manual draft";
  const lines = parseLines("At dawn\nKai: चलो!\n[The tide turns]", "English");
  lines[1].language = "Hindi";
  lines[1].note = "Editor: pause";
  commitDraft(t, { lines, created: "2026-12-24", name: "Second", author: "A" });
  assert.equal(formatLines(t.drafts![0].lines), "A manual draft");
  assert.equal(t.script, "At dawn\nKai: चलो!\n[The tide turns]");
  const restored = librarySchema.parse({ projects: [p], global: [] })
    .projects[0];
  assert.deepEqual(currentLines(restored.timelines[0]), lines);
  p.locks = ["Script"];
  restored.timelines[0].drafts!.pop();
  assert.throws(() => enforce(p, restored), /Script/);
});
