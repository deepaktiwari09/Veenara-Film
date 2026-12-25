import test from "node:test";
import assert from "node:assert/strict";
import { parseCall, targetOf, liveTools } from "../src/liveTools";
import { mutateProject, projectTool } from "../src/liveEdit";
import { rpc } from "../src/mcp";
import { project, type Library } from "../src/model";
import { librarySchema } from "../src/pack";
import { acceptStage, beginBuild } from "../src/projectBuild";

test("MCP template overrides survive checkpoints and conflicting agent suggestions", () => {
  const p = beginBuild("Orbit", true, "Off");
  p.build!.requested = { name: "Orbit launch", ratio: "9:16" };
  const restored = librarySchema.parse({ projects: [p], global: [] })
    .projects[0];
  const next = acceptStage(
    restored,
    {
      name: "Suggested",
      brief: "An orbit",
      ratio: "16:9",
      shots: [
        {
          title: "Moon",
          script: "",
          action: "Pan",
          frames: 90,
          actor: null,
          location: "Sky",
        },
      ],
    },
    10,
  );
  assert.equal(next.name, "Orbit launch");
  assert.equal(next.timelines[0].ratio, "9:16");
  assert.equal(next.build?.outline?.ratio, "9:16");
});

test("Live discovery includes template authoring; standalone MCP retains file-only tools", () => {
  const request = { jsonrpc: "2.0", id: 1, method: "tools/list" };
  const list = (live: boolean) =>
    JSON.parse(JSON.stringify(rpc(".", request, live))).result.tools;
  assert.equal(list(false).length, 4);
  assert.equal(list(true).length, Object.keys(liveTools).length + 4);
  const brief = {
    name: "Night market",
    story: "Find the last stall",
    seconds: 45,
    ratio: "9:16",
  };
  assert.equal(targetOf(parseCall("create_template", brief)), "main");
  for (const bad of [
    { id: "siege" },
    { story: " " },
    { seconds: 601 },
    { category: "Fake" },
  ])
    assert.throws(() => parseCall("create_template", { ...brief, ...bad }));
  assert.throws(() =>
    parseCall("use_template", { id: "siege", overrides: { seconds: 0 } }),
  );
  assert.equal(targetOf(parseCall("open_project", { project: 2 })), "main");
  assert.equal(
    targetOf(parseCall("inspect_project", { project: 2 })),
    "project-2",
  );
});

test("Live transactions preserve preset origins, scope, revision undo and creative locks", () => {
  let lib: Library = { projects: [project("A"), project("B")], global: [] };
  function edit(name: string, args: object) {
    const draft = structuredClone(lib);
    mutateProject(parseCall(name, { project: 1, ...args }), draft, 1, 0, 0);
    lib = librarySchema.parse(draft);
  }
  edit("create_asset", { clip: 0, kind: "Environment", name: "Grove" });
  edit("append_clip", { prompt: "Enter Grove for 2 seconds" });
  const shot = () => lib.projects[1].timelines[0].clips[1];
  assert.equal(
    shot().origins?.Environment?.asset,
    lib.projects[1].assets[0].id,
  );
  const original = shot().scene.title;
  edit("update_clip", { clip: 1, changes: { title: "New title" } });
  edit("restore_item", { clip: 1, action: "undo" });
  assert.equal(shot().scene.title, original);
  assert.equal(lib.projects[0].timelines[0].clips.length, 1);
  lib.projects[1].locks = ["Script"];
  assert.throws(() => edit("set_script", { script: "Override" }), /locked/);
  assert.throws(
    () =>
      edit("apply_edits", {
        proposal: { assets: [{ name: "Hero", kind: "Character", look: {} }] },
      }),
    /propose_character/,
  );
  assert.throws(
    () =>
      projectTool(parseCall("inspect_project", { project: 0 }), lib, 1, 0, 0),
    /Wrong project/,
  );
  assert.throws(() =>
    edit("edit_sequence", {
      edits: [
        { operation: "duplicate", index: 0 },
        { operation: "remove", index: 12 },
      ],
    }),
  );
  assert.equal(lib.projects[1].timelines[0].clips.length, 2);
});
