import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/model";
import { inspect } from "../src/quality";
import { repair } from "../src/repair";
test("Repair regenerates only the affected shot, retains history and rejects stale or locked edits", () => {
  const t = project("Fix").timelines[0],
    c = t.clips[0];
  c.scene.propX = 99;
  const issue = inspect(t)
    .flatMap((r) => r.findings)
    .find((f) => f.code === "grip")!;
  const result = repair(t, issue);
  assert.equal(result.clip.scene.propX, 0);
  assert.equal(result.clip.versions.at(-1)?.scene.propX, 99);
  assert.equal(c.scene.propX, 99);
  assert.ok(result.after < result.before);
  c.locks = ["Prop"];
  assert.throws(() => repair(t, issue), /locked/);
  t.clips[0] = result.clip;
  assert.throws(() => repair(t, issue), /changed/);
});
