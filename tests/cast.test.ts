import test from "node:test";
import assert from "node:assert/strict";
import { checkCast } from "../src/character";
import { castActor } from "../src/engine/cast";
import { beatAt } from "../src/engine/cast";
import { parts } from "../src/engine/castOptions";
import type { Painter } from "../src/engine/animation";
import {
  blankProject,
  defaults,
  revise,
  schema,
  type Scene,
} from "../src/model";
import { nextClip } from "../src/setup";
import { execute } from "../src/creative";
import { parseLibrary } from "../src/storage";
import { clip, id, type Asset } from "../src/model";
import { evaluateFrame } from "../src/engine/frame";
import { trace } from "../src/foley";
import { panels } from "../src/boards";
import { produce } from "../src/production";
import { characterQA } from "../src/characterQA";
import { planFlight, flightView } from "../src/engine/flight";
import { simulate } from "../src/engine/physics";
import { receive, resolveWorld } from "../src/engine/world";
import { continueWorld } from "../src/continuity";
import { stagingQA } from "../src/stagingQA";
import { directBoard, directionRequest } from "../src/boardDirection";
import { pack, unpack } from "../src/pack";

const scene = schema.parse({
  ...defaults,
  actor: "Nila",
  puppet: {
    age: 32,
    body: "Tall",
    head: "Oval",
    hair: "WildLong",
    beard: "None",
    eyes: "Round",
    brows: "Thick",
    nose: "Long",
    glasses: "Round",
    hat: "None",
    outfit: "Flight",
    shoes: "Boots",
    prop: "None",
    personality: "Careful",
    pants: "#292840",
    accent: "#ffa960",
    shoeColor: "#442233",
    height: 1,
    stride: 1,
    tempo: 1,
  },
});
test("Solved grip drives insert, key and spatial emitter; source beats release it and run", () => {
  const s = schema.parse({
    ...scene,
    frames: 90,
    prop: "None",
    camera: "Still",
    direction: "Insert",
    attention: "Prop",
    lightRig: "Prop",
    castBeats: [
      {
        frame: 0,
        action: "Wave",
        mood: "Happy",
        view: "Left34",
        prop: "Torch",
      },
      {
        frame: 30,
        action: "Run",
        mood: "Happy",
        view: "Right34",
        prop: "None",
      },
    ],
  });
  const frame = (f: number) => evaluateFrame(s, f, 1920, 1080);
  const { position: p, view, light } = frame(11);
  assert.equal(p.rig?.hand, 0);
  assert.equal(view.x, light?.x);
  assert.equal(view.y, light?.y);
  assert.notEqual(view.x, frame(15).view.x);
  assert.equal(frame(30).light, null);
  assert.ok(render(s, 11).length);
  const t = blankProject("Rig").timelines[0];
  t.clips = [clip(s)];
  const rows = trace(t)
    .csv.split("\n")
    .map((row) => row.split(","));
  const held = rows.filter((r) => r[2] === "held0_Torch");
  assert.equal(held.length, 30);
  assert.ok(Math.abs(Number(held[11][3]) - view.x) < 0.001);
  assert.ok(Math.abs(Number(held[11][4]) + view.y) < 0.001);
  const foot = rows.filter((r) => r[2] === "a0.foot0").map((r) => Number(r[4]));
  assert.ok(foot.slice(0, 30).every((y) => y <= 1.2));
  assert.ok(foot.filter((y, i) => y <= 1.2 && foot[i - 1] > 1.2).length >= 2);
  assert.deepEqual(frame(11).position.rig, p.rig);
});
test("Production retains reviewed ordering, versioned cast, environment and annotations", async () => {
  const t = blankProject("Show").timelines[0];
  const assets: Asset[] = [
    { id: id(), name: "Nila", kind: "Character", scene },
    {
      id: id(),
      name: "Arun",
      kind: "Character",
      scene: { ...scene, actor: "Arun" },
    },
    {
      id: id(),
      name: "Courtyard",
      kind: "Environment",
      scene: { ...scene, setting: "Forest" },
    },
  ];
  t.script = "Nila looks up.\nArun enters the courtyard.";
  t.board = panels(t, assets).reverse();
  t.board[0].note = "Hold the reaction";
  assets[0].scene = { ...scene, puppet: { ...scene.puppet!, hair: "Bald" } };
  const run = () =>
    produce(
      t,
      2,
      500,
      new AbortController().signal,
      () => {},
      undefined,
      assets,
    );
  const result = await run();
  assert.deepEqual(
    result.clips.map((c) => c.scene.actor),
    ["Arun", "Nila"],
  );
  assert.equal(result.clips[0].scene.setting, "Forest");
  assert.ok(result.clips[0].notes.includes("Hold the reaction"));
  assert.equal(result.clips[1].scene.puppet?.hair, "WildLong");
  assert.equal(result.clips[1].origins?.Character?.asset, assets[0].id);
  t.script = "Changed dialogue.";
  await assert.rejects(run(), /rebuild the storyboard/);
});
test("Character QA separates temporary held items from modular identity changes", () => {
  const t = blankProject("Review").timelines[0];
  t.clips = [clip(scene), clip({ ...scene, heldItem: "Tube" })];
  assert.deepEqual(characterQA(t).findings, []);
  t.clips[1] = clip({
    ...scene,
    puppet: { ...scene.puppet!, body: "Round", hair: "Bald", outfit: "Police" },
  });
  assert.deepEqual(
    characterQA(t)
      .findings.map((f) => f.code)
      .sort(),
    ["character-anatomy", "character-identity", "character-wardrobe"],
  );
});
test("Each wardrobe layer changes geometry independently of catalog identity", () => {
  for (const [key, options] of Object.entries({
    shirt: parts.Shirt,
    jacket: parts.Jacket,
    trousers: parts.Trousers,
    neckwear: parts.Neckwear,
    hat: parts.Hat,
    shoes: parts.Shoes,
  })) {
    const renders = options.map((value) =>
      render({ ...scene, puppet: { ...scene.puppet!, [key]: value } }),
    );
    assert.equal(new Set(renders).size, options.length, key);
  }
});
test("Agent staging is a bounded draft, with identity and annotation kept independently", () => {
  const t = blankProject("Review").timelines[0];
  t.script = "Nila: Look over here!";
  const board = panels(t, [
    { name: "Nila", kind: "Character", scene, id: id() },
  ]);
  board[0].note = "Creator note";
  assert.match(directionRequest(board), /Nila/);
  const reply = {
    index: 0,
    framing: "Close-up",
    acting: "Point",
    review: "Check the turn on mute.",
  };
  const next = directBoard(board, { panels: [reply] });
  assert.equal(next[0].note, "Creator note");
  assert.equal(next[0].scene.acting, "Point");
  assert.equal(board[0].scene.acting, "Talk");
  assert.deepEqual(next[0].characterOrigin, board[0].characterOrigin);
  for (const extra of [
    { actor: "Other" },
    { partnerAction: "Walk" },
    { reactionFrame: 999 },
    { index: 1 },
  ]) {
    assert.throws(() =>
      directBoard(board, { panels: [{ ...reply, ...extra }] }),
    );
  }
});
test("Two named performers exchange one lantern and meet palms across a shared camera journey", async () => {
  const p = blankProject("Relay"),
    t = p.timelines[0];
  p.assets = [
    { name: "Nila", id: id(), kind: "Character", scene },
    {
      name: "Arun",
      id: id(),
      kind: "Character",
      scene: {
        ...scene,
        actor: "Arun",
        puppet: { ...scene.puppet!, body: "Round" },
      },
    },
  ];
  t.script = "[Nila passes the lantern to Arun.]\n[Nila and Arun high five.]";
  const result = await produce(
    t,
    3,
    600,
    new AbortController().signal,
    () => {},
    undefined,
    p.assets,
  );
  const [a, b] = result.clips;
  assert.equal(a.scene.partner?.asset, p.assets[1].id);
  assert.equal(a.scene.interaction, "Pass");
  const review = structuredClone(result.board!);
  review[0].scene.heldItem = "Tube";
  assert.doesNotMatch(
    directionRequest(review).split("Input: ").at(-1)!,
    /Tube/,
  );
  const contact = (s: Scene) => (s.cue ?? 0) + (s.duration ?? 24);
  const sample = (s: Scene) =>
    evaluateFrame(s, contact(s), 1080, 1920).position;
  const pass = sample(a.scene),
    high = sample(b.scene);
  assert.equal(pass.rig?.item, "None");
  assert.equal(
    pass.propX,
    pass.interaction!.distance - pass.interaction!.partnerX,
  );
  assert.equal(
    pass.propY,
    pass.interaction!.partnerY + pass.partner!.rise + 39,
  );
  assert.ok(
    Math.abs(
      high.px + high.interaction!.partnerX - high.interaction!.distance,
    ) < 0.001,
  );
  assert.ok(
    Math.abs(high.hand - high.interaction!.partnerY - high.partner!.rise) <
      0.001,
  );
  assert.match(trace(result).csv, /b0\.hand1/);
  const path = planFlight(result.clips, "Story journey", 440, 0, true);
  result.clips.forEach(
    (c, i) => (c.scene = schema.parse({ ...c.scene, ...path[i] })),
  );
  assert.deepEqual(
    flightView(a.scene, a.end, 1080, 1920),
    flightView(b.scene, 0, 1080, 1920),
  );
  assert.equal(
    flightView(a.scene, contact(a.scene), 1080, 1920).x,
    pass.x + pass.scale * pass.propX,
  );
  p.timelines = [result];
  assert.deepEqual(
    (await unpack(await pack(p))).timelines[0].clips[1].scene.flightKeys,
    b.scene.flightKeys,
  );
  a.scene.prop = "None";
  assert.ok(
    stagingQA(result).findings.some((f) => f.code === "empty-exchange"),
  );
});
test("Trimmed moving parent carries local transforms; solid response and material shading are seekable", () => {
  const base = {
    id: id(),
    parent: null,
    name: "Root",
    kind: "Group" as const,
    hidden: false,
    x: 0,
    y: 0,
    angle: 0,
    scale: 1,
    color: "#888888",
    depth: 0,
    driftX: 100,
    spin: 90,
  };
  const rock = {
    ...base,
    id: id(),
    parent: base.id,
    kind: "Rock" as const,
    x: 10,
    driftX: 0,
    spin: 0,
    collisionRadius: 25,
    surface: "Metal" as const,
  };
  const c = clip({ ...scene, world: [base, rock], frames: 101 });
  c.end = 51;
  const copy = continueWorld(c).world!;
  assert.equal(resolveWorld(copy)[1].x, resolveWorld(c.scene.world!, 0.5)[1].x);
  assert.equal(resolveWorld(copy, 1)[1].angle, 45);
  const obstacle = { ...rock, parent: null, x: 0, y: 80 };
  const speed = (surface: "Metal" | "Fabric", f: number) =>
    simulate(
      {
        ...scene,
        world: [{ ...obstacle, surface }],
        throwX: 0,
        throwY: 300,
        gravity: 0,
      },
      f,
      0,
      0,
      10,
    )[0];
  assert.ok(speed("Metal", 6).vy < speed("Fabric", 6).vy);
  assert.equal(speed("Metal", 5).struck, rock.id);
  const light = {
    x: 0,
    y: -120,
    color: "#ffffff",
    power: 1,
    direction: 1,
    actorX: 0,
    cast: 0,
  };
  const lit = receive(obstacle.color, obstacle, [], light, 0);
  assert.notEqual(
    lit,
    receive(obstacle.color, { ...obstacle, surface: "Fabric" }, [], light, 0),
  );
  assert.notEqual(
    lit,
    receive(
      obstacle.color,
      obstacle,
      [{ ...obstacle, id: id(), y: 0 }],
      light,
      0,
    ),
  );
});
function render(s: Scene, f = 17) {
  const log: unknown[] = [];
  let depth = 0;
  const c = new Proxy({} as Painter, {
    get:
      (_, k) =>
      (...args: unknown[]) => {
        if (k === "save") depth++;
        if (k === "restore") depth--;
        assert.ok(depth >= 0);
        for (const v of args.flat())
          if (typeof v === "number") assert.ok(Number.isFinite(v));
        log.push([k, ...args]);
      },
  });
  castActor(c, s, f, null);
  assert.equal(depth, 0);
  return JSON.stringify(log);
}
test("C++ cast geometry changes with direction, styling, expression and timing, independent of playback order", () => {
  const start = render(scene);
  for (const list of [
    parts.View.map((angle) => ({ ...scene, angle })),
    parts.Mood.map((expressionName) => ({ ...scene, expressionName })),
    parts.Hair.map((hair) => ({
      ...scene,
      puppet: { ...scene.puppet!, hair },
    })),
  ]) {
    assert.equal(new Set(list.map((s) => render(s))).size, list.length);
  }
  for (const acting of parts.Action) render({ ...scene, acting });
  assert.notEqual(
    render({ ...scene, acting: "Walk" }),
    render({
      ...scene,
      acting: "Walk",
      puppet: { ...scene.puppet!, personality: "Lazy" },
    }),
  );
  assert.equal(render(scene), start);
});
test("Catalog rejects incomplete designs; named shots preserve a versioned identity under lock", () => {
  const a = { kind: "Character" as const, name: "Nila", look: scene };
  assert.throws(
    () => checkCast([{ ...a, look: { actor: "Lena" } }], "long hair"),
    /Incomplete/,
  );
  assert.throws(
    () =>
      checkCast(
        [
          {
            ...a,
            look: { ...scene, puppet: { ...scene.puppet!, hair: "Bald" } },
          },
        ],
        "loves her long hair",
      ),
    /long hair/,
  );
  checkCast([a], "long hair");
  const p = blankProject("Cast"),
    t = p.timelines[0];
  execute(p, 0, -1, { message: "cast", assets: [a] }, "cast");
  const c = nextClip(
    {
      shot: {
        actor: a.name,
        castMode: "On screen",
        title: "Beat",
        camera: "Still",
        frames: 90,
        script: "",
        hair: "#ffffff",
        acting: "Wave",
      },
    },
    t,
    p.assets,
  );
  t.clips.push(c);
  assert.equal(c.scene.hair, scene.hair);
  assert.equal(c.origins?.Character?.asset, p.assets[0].id);
  c.locks.push("Character");
  revise(c, { expressionName: "Thinking" }, "performance");
  assert.throws(
    () => revise(c, { puppet: { ...scene.puppet!, hair: "Short" } }, "change"),
    /locked/,
  );
  const saved = parseLibrary(JSON.stringify({ projects: [p], global: [] }));
  assert.deepEqual(
    saved.projects[0].timelines[0].clips[0].scene.puppet,
    scene.puppet,
  );
});
test("Performance cues seek independently, inherit the preceding mood and reject out-of-order frames", () => {
  const beats = [
    { frame: 0, action: "Scratch", mood: "Smug", prop: "None", view: "Front" },
    {
      frame: 51,
      action: "DoubleTake",
      mood: "Shocked",
      prop: "None",
      view: "Right34",
    },
  ];
  const s = schema.parse({ ...scene, castBeats: beats });
  assert.equal(beatAt(s, 50).beat.action, "Scratch");
  assert.equal(beatAt(s, 51).previous.mood, "Smug");
  const end = render(s, 62);
  assert.notEqual(render(s, 30), end);
  assert.equal(render(s, 62), end);
  assert.throws(() => schema.parse({ ...s, castBeats: [...beats].reverse() }));
});
