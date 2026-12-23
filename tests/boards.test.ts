import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/model";
import { panels, panelScene } from "../src/boards";
import { librarySchema } from "../src/pack";
test("Boards retain script provenance when reordered and support independent framing", () => {
  const p = project("Dawn"),
    t = p.timelines[0];
  t.script = "Kai: Where?\n\n[The boat appears]";
  t.board = panels(t).reverse();
  assert.equal(t.board[0].line, 3);
  assert.equal(t.board[0].scene.script, "");
  assert.equal(t.board[1].scene.actor, "Kai");
  assert.equal(
    panelScene({ ...t.board[1], choice: "Close-up" }).direction,
    "Reaction",
  );
  assert.equal(
    librarySchema.parse({ projects: [p], global: [] }).projects[0].timelines[0]
      .board![0].source,
    "The boat appears",
  );
});
