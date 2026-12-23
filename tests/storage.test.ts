import test from "node:test";
import assert from "node:assert/strict";
import {
  Writer,
  recover,
  parseLibrary,
  preferences,
  defaultsForSettings,
} from "../src/storage";
import { project } from "../src/model";

test("A burst preserves checkpoints, skips superseded edits and retries from last commit", async () => {
  const calls: string[] = [];
  const writer = new Writer(42, async (head, data, label) => {
    calls.push(`${head}:${data}:${label}`);
    if (data === "failed") throw Error("disk full");
    return head + 1;
  });
  const results = await Promise.all(
    ["a", "b", "c", "d"].map((value) =>
      writer.write(value, value === "b" ? "named" : null, 25),
    ),
  );
  assert.deepEqual(results, [false, false, false, true]);
  await assert.rejects(writer.write("failed", null, 25));
  await writer.write("retry", null, 25);
  assert.deepEqual(calls, [
    "42:b:named",
    "43:d:null",
    "44:failed:null",
    "44:retry:null",
  ]);
});
test("Startup skips malformed and incomplete revisions, but never treats lost data as a new install", async () => {
  const rows = [3, 2, 1].map((id) => ({ id, label: null, created: null }));
  const legacy = { projects: [project("legacy", true)], global: [] };
  const read = async (id: number) =>
    parseLibrary(
      id === 3 ? "{" : id === 2 ? '{"projects":[]}' : JSON.stringify(legacy),
    );
  assert.deepEqual(await recover(rows, read), { source: 1, library: legacy });
  await assert.rejects(recover(rows.slice(0, 2), read), /preserved/);
  await assert.rejects(
    recover(rows, async () => {
      throw Error("db locked");
    }),
    /db locked/,
  );
});
test("Preferences migrate old fields and recover from corrupt JSON", () => {
  assert.deepEqual(preferences("{"), defaultsForSettings);
  assert.deepEqual(
    preferences('{"program":"custom","mode":"Manual","retention":"-1"}'),
    { ...defaultsForSettings, program: "custom", mode: "Manual" },
  );
});
