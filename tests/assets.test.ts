import test from "node:test";
import assert from "node:assert/strict";
import {
  project,
  placeAsset,
  id,
  defaults,
  proposal,
  type Asset,
} from "../src/model";
import { usage, capture, fork, publish, version, matches } from "../src/assets";
import { execute } from "../src/creative";
import { preview } from "../src/agent";
import { parseLibrary } from "../src/storage";
import { pack, unpack } from "../src/pack";

test("Legacy assets gain durable identity; restoring a version never changes placed shots", async () => {
  const legacy = project("Legacy", true);
  legacy.assets.push({ name: "Hero", kind: "Character", scene: defaults });
  const lib = parseLibrary(JSON.stringify({ projects: [legacy], global: [] }));
  const p = lib.projects[0],
    t = p.timelines[0],
    a = p.assets[0];
  assert.ok(a.id);
  t.clips[1].scene.coat = "#223344";
  publish(a, capture(t.clips[1], a.kind));
  placeAsset(t, 0, a, false, 0, 0, "test");
  publish(a, a.history![0]);
  assert.equal(version(a), 3);
  assert.equal(t.clips[0].scene.coat, "#223344");
  assert.equal(a.scene.coat, defaults.coat);
  const copy = await unpack(await pack(p));
  assert.equal(copy.assets[0].id, a.id);
  assert.equal(copy.assets[0].history![1].scene.coat, "#223344");
  lib.projects.push(copy);
  const placements = usage(lib, 0).get(`false:${a.id}`)!;
  assert.deepEqual(
    placements.map((x) => x.version),
    [2],
  );
});
test("Global copies have independent versions and placements across projects", () => {
  const a: Asset = {
    kind: "Clip",
    id: id(),
    name: "Night",
    scene: defaults,
    tags: ["Blue"],
    range: [20, 80],
  };
  const b = fork(a, "New");
  assert.notEqual(b.id, a.id);
  assert.ok(matches(b, "blue NEW"));
  b.tags!.push("cold");
  assert.equal(matches(a, "cold"), false);
  const projects = [project("A"), project("B")];
  for (const p of projects)
    placeAsset(p.timelines[0], 0, b, true, 0, 1, "test");
  const placements = usage({ projects, global: [b] }, 0).get(`true:${b.id}`)!;
  assert.deepEqual(
    placements.map((x) => x.pi),
    [0, 1],
  );
  assert.equal(projects[1].timelines[0].clips[1].start, 20);
});
test("Agent versions respect catalog locks, archive state and shot locks", () => {
  const p = project("Cast", true);
  const a: Asset = {
    kind: "Environment",
    name: "Room",
    scene: defaults,
    id: id(),
  };
  p.assets.push(a);
  const save = proposal.parse({
    message: "updated",
    tools: [{ tool: "catalog.version", asset: 0, index: 1 }],
  });
  const use = proposal.parse({
    message: "use",
    tools: [{ tool: "catalog.use", asset: 0, index: 0 }],
  });
  p.locks = ["Catalog"];
  assert.throws(() => preview(p, 0, 0, save, "test"), /locked/);
  assert.equal(version(a), 1);
  p.locks = [];
  execute(p, 0, 0, save, "test");
  assert.equal(a.scene.setting, "Forest");
  a.archived = true;
  assert.throws(() => preview(p, 0, 0, use, "test"), /Unarchive/);
  a.archived = false;
  p.timelines[0].clips[0].locks = ["Environment"];
  assert.throws(() => preview(p, 0, 0, use, "test"), /locked/);
});
test("Sound placements use shot boundaries, respect Audio locks and retain source levels", () => {
  const p = project("Mix", true),
    t = p.timelines[0];
  const a: Asset = {
    kind: "Sound",
    name: "Hit",
    scene: defaults,
    id: id(),
    sound: { key: id(), volume: 0.4 },
  };
  p.assets.push(a);
  const use = proposal.parse({
    message: "add",
    tools: [{ tool: "catalog.use", asset: 0, index: 1 }],
  });
  p.locks = ["Audio"];
  assert.throws(() => preview(p, 0, 0, use, "test"), /locked/);
  p.locks = [];
  execute(p, 0, 0, use, "test");
  assert.equal(t.tracks![0].at, t.clips[0].end);
  t.tracks![0].volume = 0.8;
  assert.equal(a.sound!.volume, 0.4);
  const lib = parseLibrary(JSON.stringify({ global: [], projects: [p] }));
  assert.equal(usage(lib, 0).get(`false:${a.id}`)![0].version, 1);
});
