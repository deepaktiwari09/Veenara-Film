import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/model";
import { produce } from "../src/production";
test("Production enforces budgets before inference and preserves source through cancellation and delivery", async () => {
  const t = project("Show").timelines[0],
    controller = new AbortController();
  t.script = "Hello there.\n[The light changes]\nNow look again.";
  const before = structuredClone(t);
  await assert.rejects(
    produce(t, 2, 900, controller.signal, () => {}),
    /Shot budget/,
  );
  const next = await produce(t, 3, 900, controller.signal, () => {});
  assert.equal(next.cues?.[1].at, next.clips[0].end + next.clips[1].end);
  assert.equal(next.captions?.lines.length, 2);
  await assert.rejects(
    produce(t, 3, 900, controller.signal, () => controller.abort()),
  );
  assert.deepEqual(t, before);
});
