import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { rpc } from "../src/mcp";
import { importScene } from "../src/runtimeBridge";
test("MCP creates, edits and imports isolated scene revisions and rejects traversal or overwrite", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "vas-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const call = (name: string, args: unknown) =>
    JSON.stringify(
      rpc(root, {
        jsonrpc: "2.0",
        method: "tools/call",
        id: 1,
        params: { name, arguments: args },
      }),
    );
  const a = {
    output: "test.vascene",
    name: "test",
    ratio: "16:9",
    prompts: ["Run for 2 seconds"],
  };
  assert.match(call("create_scene", a), /structuredContent/);
  assert.match(call("create_scene", a), /isError/);
  assert.match(call("inspect_scene", { file: "../test.vascene" }), /isError/);
  assert.match(
    call("edit_scene", {
      file: a.output,
      output: "v2.vascene",
      operations: [{ op: "trim", index: 0, start: 2, end: 24 }],
    }),
    /structuredContent/,
  );
  const p = await importScene(
    JSON.parse(readFileSync(join(root, "v2.vascene"), "utf8")),
    async () => {},
  );
  assert.equal(p.timelines[0].clips[0].start, 2);
  assert.equal(
    JSON.parse(readFileSync(join(root, a.output), "utf8")).clips[0].start,
    0,
  );
});
