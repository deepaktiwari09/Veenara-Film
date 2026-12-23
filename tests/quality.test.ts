import test from "node:test";
import assert from "node:assert/strict";
import { inspect, inspectSources } from "../src/quality";
import { id, project } from "../src/model";
test("Inspector distinguishes missing assets from mistimed tracks and deduplicates reads", async () => {
  const t = project("QA").timelines[0],
    a = { name: "Missing", key: id(), at: 400, volume: 1 };
  t.tracks = [a, { ...a, at: 15 }];
  const report = await inspectSources(t, async () => new Blob([]));
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].severity, "Error");
  assert.ok(
    inspect(t).some((r) => r.findings.some((a) => a.code === "late-track")),
  );
  assert.equal(
    (await inspectSources(t, async () => new Blob(["audio"]))).findings.length,
    0,
  );
});
