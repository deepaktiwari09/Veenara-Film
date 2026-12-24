import test from "node:test";
import assert from "node:assert/strict";
import { blankProject, project, proposal } from "../src/model";
import { context, enforce, execute, taskRequest } from "../src/creative";
import { preview } from "../src/agent";
import { pack, unpack } from "../src/pack";
import { parseLibrary } from "../src/storage";

test("A writer and asset designer can work before a first shot exists", () => {
  const p = blankProject("Draft");
  assert.deepEqual(
    context({ projects: [p], global: [] }, 0, 0, -1).creative.continuity,
    [],
  );
  execute(p, 0, -1, { message: "ready", script: "Opening beat" }, "write");
  execute(
    p,
    0,
    -1,
    {
      message: "saved",
      assets: [{ kind: "Character", name: "Kim", look: { actor: "Kim" } }],
    },
    "design",
  );
  assert.equal(p.timelines[0].script, "Opening beat");
  assert.equal(p.assets[0].scene.actor, "Kim");
  assert.equal(p.assets[0].scene.prop, "None");
  assert.deepEqual(p.timelines[0].clips, []);
  assert.throws(
    () =>
      preview(p, 0, -1, { message: "edit", patch: { actor: "Kim" } }, "edit"),
    /Create a shot/,
  );
});

test("Creator defaults travel between projects; overrides and decisions stay scoped", async () => {
  const p = project("A", true),
    other = project("B");
  p.profile = { language: "Hindi", audience: "" };
  const lib = {
    creator: { language: "English", audience: "students" },
    projects: [p, other],
    global: [],
  };
  execute(
    p,
    0,
    0,
    {
      message: "saved",
      remember: [
        { scope: "series", decision: "night" },
        { scope: "clip", decision: "glasses" },
        { scope: "timeline", decision: "quiet" },
      ],
    },
    "test",
  );
  const saved = parseLibrary(JSON.stringify(lib));
  const a = context(saved, 0, 0, 0).creative,
    b = context(saved, 1, 0, 0).creative;
  assert.deepEqual(a.preferences, { language: "Hindi", audience: "students" });
  assert.equal(b.preferences.language, "English");
  assert.equal(b.series, undefined);
  assert.equal(a.clip, "glasses");
  assert.equal(context(saved, 0, 0, 1).creative.clip, undefined);
  const copy = await unpack(await pack(p));
  assert.deepEqual(copy, p);
  assert.equal("creator" in copy, false);
});
test("Project protections reject direct, indirect and cross-timeline edits", () => {
  const p = project("A", true);
  p.timelines.push(structuredClone(p.timelines[0]));
  p.locks = ["Character", "Format", "Sequence", "Bible", "Script"];
  p.assets.push({
    name: "Other",
    kind: "Character",
    scene: { ...p.timelines[0].clips[0].scene, actor: "New" },
  });
  for (const change of [
    { patch: { actor: "Other" } },
    { tools: [{ tool: "catalog.use", index: 1, asset: 0 }] },
    { tools: [{ tool: "timeline.format", ratio: "9:16" }] },
    { edits: [{ operation: "move", index: 0, to: 2 }] },
    { remember: [{ scope: "series", decision: "changed" }] },
    { script: "new" },
  ]) {
    assert.throws(
      () =>
        preview(
          p,
          1,
          0,
          proposal.parse({ message: "test", ...change }),
          "test",
        ),
      /locked/,
    );
  }
  const copy = structuredClone(p);
  copy.timelines[1].clips[1].scene.coat = "#223344";
  assert.throws(() => enforce(p, copy), /Character/);
  assert.doesNotThrow(() =>
    preview(p, 0, 0, { message: "OK", patch: { mood: "Happy" } }, "test"),
  );
});
test("Plan survives packing, resumes from its first unfinished task and rejects no-op completion", async () => {
  const p = project("Plan");
  execute(
    p,
    0,
    0,
    {
      message: "ok",
      plan: [
        { action: "script", instruction: "Write" },
        { action: "shots", instruction: "Append" },
      ],
    },
    "goal",
  );
  execute(p, 0, 0, { message: "Written", script: "First line" }, "step", true);
  const copy = await unpack(await pack(p)),
    plan = copy.timelines[0].plan!;
  assert.equal(taskRequest(plan).step.action, "shots");
  assert.throws(
    () =>
      preview(
        copy,
        0,
        0,
        { message: "Added", shots: [{}], script: "Unrequested rewrite" },
        "step",
        true,
      ),
    /outside the shots step/,
  );
  assert.throws(
    () => preview(copy, 0, 0, { message: "Done" }, "step", true),
    /No shots/,
  );
  copy.locks = ["Sequence"];
  assert.throws(
    () => preview(copy, 0, 0, { message: "Done", shots: [{}] }, "step", true),
    /locked/,
  );
  assert.deepEqual(plan.results, ["Written"]);
  copy.locks = [];
  execute(
    copy,
    0,
    0,
    { message: "Added", shots: [{ title: "Second" }] },
    "step",
    true,
  );
  assert.throws(() => taskRequest(plan), /complete/);
  assert.equal(copy.timelines[0].clips.length, 2);
});
