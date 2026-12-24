import test from "node:test";
import assert from "node:assert/strict";
import {
  fromIdea,
  setupRequest,
  destination,
  reviewDirection,
} from "../src/setup";
import { mergeWindow, parseLibrary } from "../src/storage";
import { project, defaults, id, type Library } from "../src/model";
import { ResponseStream } from "../src/agent";
import { paint, type Painter } from "../src/engine/animation";
import { resolveWorld } from "../src/engine/world";
import { nextClip, nextClipRequest } from "../src/setup";
import { fromProject, promptFor, templates } from "../src/briefs";

test("Dashboard briefs carry edits into proposal context without changing the source timeline", () => {
  const p = project("Archive", true);
  p.timelines.push({
    ...p.timelines[0],
    ratio: "4:5",
    script: "Return the lantern.",
  });
  p.bible = "A foggy crossing.";
  p.chat = ["Private discussion"];
  const before = structuredClone(p);
  const brief = fromProject(p, 1);
  brief.language = "Hindi";
  brief.seconds = 75;
  const request = setupRequest(promptFor(brief));
  assert.match(request, /75-second Archive video in 4:5/);
  assert.match(request, /Language: Hindi/);
  assert.match(request, /Return the lantern/);
  assert.match(request, /A foggy crossing/);
  assert.doesNotMatch(request, /Private discussion/);
  assert.deepEqual(p, before);
  assert.equal(new Set(templates.map((t) => t.id)).size, 30);
  assert.ok(
    templates.every(
      (t) => promptFor(t).includes(t.check) && t.check && t.direction,
    ),
  );
});

test("Next clip uses the timeline tail, never edits existing shots and rejects unrelated edits", () => {
  const t = project("Film", true).timelines[0];
  const original = structuredClone(t);
  const request = nextClipRequest(t, "film", "show the next action");
  assert.match(request, /Home again/);
  const shot = {
    title: "Reveal",
    frames: 90,
    script: "",
    camera: "Pan",
    castMode: "On screen",
    actor: t.clips.at(-1)!.scene.actor,
  };
  const result = nextClip({ shot }, t);
  assert.equal(result.scene.prop, "None");
  assert.equal(result.scene.camera, "Pan");
  assert.equal(result.end, 90);
  assert.equal(result.scene.coat, t.clips.at(-1)!.scene.coat);
  assert.throws(() => nextClip({ shot, patch: { script: "edited" } }, t));
  assert.throws(() => nextClip({ shots: [shot, shot] }, t));
  assert.deepEqual(t, original);
});

const setup = {
  name: "Outpost",
  brief: "Watch the horizon",
  timeline: "First Light",
  ratio: "9:16",
  shots: [
    { title: "Open", script: "Look up.", actor: "Sam", frames: 30 },
    {
      title: "Close",
      script: "There!",
      actor: "Sam",
      frames: 90,
      prop: "Crystal",
    },
  ],
};
test("Agent drawings replace stock scenery, animate independently and survive edits", () => {
  const drawings = [
    { name: "ribbon", art: [["poly", "#f3a020", -18, 5, 0, -12, 25, 16]] },
  ];
  const shot = {
    ...setup.shots[0],
    castMode: "Off screen",
    layers: [{ name: "ribbon", x: -60, driftX: 120 }],
  };
  const p = fromIdea({ ...setup, drawings, shots: [shot] }, "test");
  const s = p.timelines[0].clips[0].scene;
  assert.equal(s.prop, "None");
  assert.equal(resolveWorld(s.world!, 1)[0].x, 60);
  assert.equal(resolveWorld(s.world!, 0)[0].x, -60);
  const calls: string[] = [];
  const painter = new Proxy(
    {},
    { get: (_, key) => () => calls.push(String(key)) },
  ) as Painter;
  paint(painter, 960, 540, s, 0);
  assert.equal(calls.filter((x) => x === "poly").length, 1);
  assert.ok(!calls.includes("dot") && !calls.includes("rect"));
  assert.deepEqual(
    parseLibrary(JSON.stringify({ projects: [p], global: [] })).projects[0],
    p,
  );
  const edit = new ResponseStream("stdin").finish(
    JSON.stringify({
      message: "edit",
      drawings,
      tools: [
        { tool: "clip.revise", index: 0, changes: { layers: shot.layers } },
      ],
    }),
  );
  const call = edit.tools![0];
  assert.ok(
    call.tool === "clip.revise" && call.changes.world?.[0].art?.length === 1,
  );
  assert.throws(
    () => fromIdea({ ...setup, drawings: [], shots: [shot] }, "test"),
    /Missing drawing/,
  );
  assert.throws(() =>
    fromIdea(
      {
        ...setup,
        drawings: [{ name: "ribbon", art: [["oval", "#112233", 0, 0, -1, 5]] }],
        shots: [shot],
      },
      "test",
    ),
  );
});
test("Narration, names and camera changes alone cannot conceal repeated staging", () => {
  const shots = ["Push", "Pull", "Pan"].map((camera, i) => ({
    ...setup.shots[0],
    camera,
    script: String(i),
    title: String(i),
  }));
  assert.match(
    reviewDirection(fromIdea({ ...setup, shots }, "test")).join(),
    /Identical staging/,
  );
});
test("Dashboard setup builds editable shots, a script and reusable cast without an extra demo shot", () => {
  const raw = new ResponseStream("stdin").json(JSON.stringify(setup));
  const p = fromIdea(raw, "A four-second short");
  assert.equal(p.timelines[0].ratio, "9:16");
  assert.deepEqual(
    p.timelines[0].clips.map((c) => c.end),
    [30, 90],
  );
  assert.equal(p.timelines[0].script, "Look up.\nThere!");
  assert.equal(p.assets.filter((a) => a.kind === "Character").length, 1);
  assert.equal(p.assets[0].scene.actor, "Sam");
  assert.match(setupRequest("A short", { language: "Hindi" }), /Hindi/);
  assert.deepEqual(
    parseLibrary(JSON.stringify({ projects: [p], global: [] })).projects[0],
    p,
  );
});
test("Setup asks for compact storyboard choices and still accepts richer scene replies", () => {
  const request = setupRequest("test");
  assert.ok(request.length < 8000);
  assert.match(request, /"camera"/);
  assert.match(request, /"cameraMove"/);
  const shot = { ...setup.shots[0], blinkPeriod: 137 };
  assert.equal(
    fromIdea({ ...setup, shots: [shot] }, "test").timelines[0].clips[0].scene
      .blinkPeriod,
    shot.blinkPeriod,
  );
});
test("Invalid setup, unrelated tools and overlong edits fail before creation", () => {
  for (const invalid of [
    { shots: [] },
    { tools: [{}] },
    { shots: setup.shots.map((s) => ({ ...s, frames: 18000 })) },
    { shots: [{ ...setup.shots[0], actor: 23 }] },
  ])
    assert.throws(() => fromIdea({ ...setup, ...invalid }, "idea"));
});
test("A resumed playhead is bounded by the selected timeline after a trim", () => {
  const p = fromIdea(setup, "idea");
  p.timelines.push(project("two").timelines[0]);
  assert.equal(destination(p, '{"frame":999,"timeline":1}').frame, 239);
  assert.deepEqual(destination(p, '{"timeline":45,"frame":50}'), {
    frame: 0,
    timeline: 0,
    opened: 0,
  });
  assert.equal(destination(p, "bad", 1).timeline, 1);
});
test("Interleaved edits, undo and creation preserve changes outside the owning window", () => {
  const base: Library = { projects: [project("A"), project("B")], global: [] };
  const a = structuredClone(base),
    b = structuredClone(base);
  a.projects[0].bible = "A edit";
  b.projects[1].bible = "B edit";
  const latest = mergeWindow(base, a, base, 0);
  latest.projects.push(project("C"));
  const saved = mergeWindow(base, b, latest, 1);
  assert.deepEqual(
    saved.projects.map((p) => p.bible),
    ["A edit", "B edit", ""],
  );
  const undo = mergeWindow(a, base, saved, 0);
  assert.deepEqual(
    undo.projects.map((p) => p.bible),
    ["", "B edit", ""],
  );
  assert.equal(undo.projects[2].name, "C");
  assert.throws(() => mergeWindow(base, base, saved, 0), /another session/);
});
test("Shared assets merge independently but conflicting changes fail, even for legacy libraries", () => {
  const raw = JSON.stringify({
    projects: [project("A"), project("B")],
    global: [{ name: "Hero", kind: "Character", scene: defaults }],
  });
  const base = parseLibrary(raw),
    a = parseLibrary(raw),
    b = parseLibrary(raw);
  a.global[0].name = "New";
  b.global.push({
    name: "Sidekick",
    kind: "Character",
    scene: defaults,
    id: id(),
  });
  assert.deepEqual(
    mergeWindow(base, b, a, 1).global.map((a) => a.name),
    ["New", "Sidekick"],
  );
  b.global[0].name = "Conflict";
  assert.throws(() => mergeWindow(base, b, a, 1), /global asset/);
});
