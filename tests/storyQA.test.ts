import test from "node:test";
import assert from "node:assert/strict";
import { id, project } from "../src/model";
import { commitDraft, parseLines } from "../src/writing";
import { storyQA } from "../src/storyQA";
test("Story review uses edited cue order and flags missing payoff coverage without changing the script", () => {
  const t = project("Cut").timelines[0],
    lines = parseLines("Where did the water go?\nThe tank is empty.");
  lines[0].hook = true;
  lines[1].payoff = true;
  commitDraft(t, { lines, name: "Draft", author: "Writer", created: "today" });
  t.cues = lines.map((line, i) => ({
    id: id(),
    role: "Narrator",
    text: line.text,
    at: i ? 20 : 100,
    language: "en",
    direction: "",
  }));
  const before = structuredClone(t);
  const flags = storyQA(t).findings;
  assert.ok(flags.some((f) => f.code === "late-hook" && f.frame === 100));
  assert.ok(flags.some((f) => f.code === "payoff-order" && f.frame === 20));
  assert.ok(flags.some((f) => f.code === "payoff-coverage"));
  assert.deepEqual(t, before);
  t.clips[0].scene.script = lines[1].text;
  assert.ok(!storyQA(t).findings.some((f) => f.code === "payoff-coverage"));
});
