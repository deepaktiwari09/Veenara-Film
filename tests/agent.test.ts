import test from "node:test";
import assert from "node:assert/strict";
import { ResponseStream, preview, checkVisualPass } from "../src/agent";
import { project, proposal, apply } from "../src/model";

const change = {
  message: "हरा 🟢",
  tools: [{ tool: "clip.revise", index: 0, changes: { coat: "#31ab60" } }],
};
const text = JSON.stringify(change);
test("Visual direction requires real changes for every animated shot and rejects script or timing changes", () => {
  const t = project("Existing", true).timelines[0];
  const tools = t.clips.map((_, index) => ({
    tool: "clip.revise" as const,
    index,
    changes: { camera: "Still" as const },
  }));
  assert.doesNotThrow(() => checkVisualPass({ message: "done", tools }, t));
  assert.throws(
    () => checkVisualPass({ message: "done", tools: tools.slice(1) }, t),
    /Missing/,
  );
  for (const changes of [
    { script: "overwritten" },
    { frames: 20 },
    { camera: t.clips[0].scene.camera },
  ]) {
    assert.throws(
      () =>
        checkVisualPass(
          {
            message: "done",
            tools: [{ ...tools[0], changes }, ...tools.slice(1)],
          },
          t,
        ),
      /visual change/,
    );
  }
});
const envelopes = {
  opencode: [{ type: "text", part: { text } }],
  codex: [
    { type: "item.completed", item: { type: "reasoning", text: "ignore" } },
    { type: "item.completed", item: { type: "agent_message", text } },
  ],
  claude: [
    { type: "stream_event", event: { delta: { type: "text_delta", text } } },
    { type: "result", result: text },
  ],
  gemini: [
    { type: "message", role: "user", content: "ignore" },
    {
      type: "message",
      role: "assistant",
      delta: true,
      content: text.slice(0, 12),
    },
    {
      type: "message",
      role: "assistant",
      delta: true,
      content: text.slice(12),
    },
  ],
  stdin: [change],
};
for (const [adapter, events] of Object.entries(envelopes)) {
  test(`${adapter} preserves split UTF-8 and extracts only the assistant proposal`, () => {
    const reply = events.map((e) => JSON.stringify(e)).join("\r\n") + "\n";
    const stream = new ResponseStream(adapter);
    for (const byte of new TextEncoder().encode(reply)) stream.push([byte]);
    assert.match(stream.progress(), /हरा 🟢/);
    assert.deepEqual(stream.finish(), change);
    assert.deepEqual(new ResponseStream(adapter).finish(reply.trim()), change);
  });
}
test("Provider error, extra JSON and unknown tools cannot become edits", () => {
  assert.throws(
    () =>
      new ResponseStream("gemini").finish(
        JSON.stringify({ type: "message", role: "assistant", content: text }) +
          '\n{"type":"error","message":"account unavailable"}',
      ),
    /account unavailable/,
  );
  assert.throws(() => new ResponseStream("stdin").finish(text + text));
  assert.throws(() =>
    new ResponseStream("stdin").finish(
      '{"message":"bad","tools":[{"tool":"exec"}]}',
    ),
  );
});
test("Preview rejects a late locked change without touching earlier shots", () => {
  const p = project("Test", true),
    t = p.timelines[0];
  t.clips[1].locks.push("Character");
  const data = proposal.parse({
    message: "test",
    tools: [
      { tool: "timeline.format", ratio: "9:16" },
      { tool: "clip.revise", index: 1, changes: { actor: "Other" } },
    ],
  });
  assert.throws(() => preview(p, 0, 0, data, "note"), /locked/);
  assert.equal(t.ratio, "16:9");
});
test("Sequential tool indices address the new shot, respecting its source trim", () => {
  const p = project("QA"),
    t = p.timelines[0];
  p.assets.push({
    name: "Green",
    kind: "Character",
    scene: { ...t.clips[0].scene, coat: "#31ab60" },
  });
  const data = proposal.parse({
    message: "test",
    tools: [
      { tool: "clip.append", scene: { frames: 60 } },
      { tool: "catalog.use", asset: 0, index: 1 },
      { tool: "clip.note", index: 1, frame: 59, text: "cut" },
    ],
  });
  apply(t, t.clips[0], data, "note", p);
  assert.equal(t.clips[1].scene.coat, "#31ab60");
  assert.deepEqual(t.clips[1].notes, ["F59 · cut"]);
});
