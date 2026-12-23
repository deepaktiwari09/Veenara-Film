import test from "node:test";
import assert from "node:assert/strict";
import { characterQA } from "../src/characterQA";
import { project } from "../src/model";
test("Locked appearance supersedes the first shot without conflating performers or explicit defaults", () => {
  const t = project("Continuity", true).timelines[0];
  const [a, b, c] = t.clips;
  b.locks = ["Character"];
  b.scene.actor = a.scene.actor;
  b.scene.skin = "#000000";
  b.scene.outfit = "Hoodie";
  b.scene.reach = 1;
  c.scene.actor = "Different";
  const { findings } = characterQA(t);
  assert.ok(
    findings.some((f) => f.code === "character-identity" && f.frame === 0),
  );
  assert.ok(findings.some((f) => f.code === "character-wardrobe"));
  assert.ok(
    !findings.some((f) => f.code === "character-anatomy" || f.frame !== 0),
  );
});
