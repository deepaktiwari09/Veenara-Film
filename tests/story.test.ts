import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/story";
import { parseLines } from "../src/writing";
test("Review links timing and causal gaps to specific script lines", () => {
  const lines = parseLines(
    "One two three four five six seven eight nine ten eleven twelve\nKai: Where?\n[Door opens]",
  );
  lines[1].hook = true;
  lines[1].beat = "Need";
  lines[2].beat = "Find";
  lines[2].payoff = true;
  const report = analyze(lines, 60);
  assert.equal(report.rows[1].start, 12);
  assert.ok(
    report.issues.some(
      (i) => i.message.includes("Hook starts") && i.line === 1,
    ),
  );
  assert.ok(
    report.issues.some((i) => i.message.includes("causes") && i.line === 2),
  );
  lines[2].cause = "He followed the signal";
  assert.ok(
    !analyze(lines, 60).issues.some((i) => i.message.includes("causes")),
  );
  assert.ok(!report.missing.includes("Find"));
});
