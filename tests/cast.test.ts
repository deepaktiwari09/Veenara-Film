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
import { simulate, worldAt } from "../src/engine/physics";
import { receive, resolveWorld } from "../src/engine/world";
import { continueWorld } from "../src/continuity";
import { stagingQA } from "../src/stagingQA";
import { directBoard, directionRequest } from "../src/boardDirection";
import { pack, unpack } from "../src/pack";
import { relayPlan } from "../src/engine/ensemble";
import { contribution } from "../src/pixelQA";
import { repair } from "../src/repair";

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
test("Four actors relay one lit prop between moving grips on a seekable camera clock", async () => {
  const p = blankProject("Arc"),
    t = p.timelines[0];
  p.assets = ["Nila", "Arun", "Jo", "Ira"].map((name) => ({
    id: id(),
    kind: "Character",
    name,
    scene: { ...scene, actor: name },
  }));
  t.script =
    "[Nila passes the lantern to Arun, then Arun throws it to Jo, then Jo tosses it to Ira.]";
  const result = await produce(
    t,
    3,
    600,
    new AbortController().signal,
    () => {},
    undefined,
    p.assets,
  );
  const c = result.clips[0],
    s = c.scene;
  assert.equal(s.partner?.name, "Arun");
  const steps = relayPlan(s);
  assert.deepEqual(
    steps.map((r) => s.ensemble![r.i].name),
    ["Jo", "Ira"],
  );
  s.ensemble![0].travel = 45;
  Object.assign(s, planFlight([c], "Story journey", 0, 0, false)[0]);
  const sample = (f: number) => evaluateFrame(s, f, 1280, 720);
  for (const { i, launch, land } of steps) {
    const { position: q, ensemble, light } = sample(land);
    const a = ensemble.find((a) => a.i === i)!;
    const wrist = a.rig.hands[a.rig.hand];
    assert.equal(q.relay?.contact, true);
    assert.ok(Math.abs(light!.x - a.x - wrist.x * a.size) < 1e-5);
    assert.ok(
      Math.abs(light!.y - a.y - wrist.y * a.size - 39 * q.scale) < 1e-5,
    );
    const mid = sample((launch + land) / 2);
    const first = sample(launch);
    assert.ok(mid.position.relay?.airborne);
    assert.ok(mid.light!.y < (first.light!.y + light!.y) / 2);
    assert.deepEqual(sample(land).light, light);
    assert.ok(
      trace(result).reactions.some(
        (r) => r.frame === land && r.sound === "touch",
      ),
    );
  }
  p.timelines = [result];
  assert.deepEqual(
    relayPlan((await unpack(await pack(p))).timelines[0].clips[0].scene),
    steps,
  );
  s.ensemble![1].receiveAt = steps[0].land;
  const issue = stagingQA(result).findings.find(
    (f) => f.code === "invalid-relay",
  )!;
  const fixed = repair(result, issue);
  assert.equal(relayPlan(fixed.clip.scene).length, 2);
  assert.equal(relayPlan(s).length, 1);
  c.locks.push("Performance");
  assert.throws(() => repair(result, issue));
});
test("Phone-scale visibility isolates the target rather than unrelated changes elsewhere", () => {
  const base = new Uint8ClampedArray(32 * 32 * 4),
    picture = base.slice();
  picture.fill(255, 0, 32 * 4 * 8);
  assert.equal(contribution(picture, base, 32, 32, 16, 16, 4).visible, 0);
  picture.fill(180, 32 * 4 * 12, 32 * 4 * 20);
  assert.equal(contribution(picture, base, 32, 32, 16, 16, 4).coverage, 1);
});
test("Supporting cast retain snapshots, separate cues, visibility checks and spatial traces", async () => {
  const p = blankProject("Witness"),
    t = p.timelines[0];
  p.assets = ["Nila", "Arun", "Jo", "Ira"].map((name) => ({
    id: id(),
    kind: "Character",
    name,
    scene: { ...scene, actor: name },
  }));
  t.script = "[Nila and Jo pass the lantern to Arun as Ira watches.]";
  const board = panels(t, p.assets);
  const s = board[0].scene;
  assert.equal(s.partner?.name, "Arun");
  assert.deepEqual(
    s.ensemble?.map((a) => a.name),
    ["Jo", "Ira"],
  );
  const cue = {
    index: 0,
    action: "Run",
    reaction: "Shocked",
    reactionFrame: 9,
  };
  const direct = (supporting: unknown[]) =>
    directBoard(board, {
      panels: [
        {
          index: 0,
          framing: "Performance",
          review: "Check the witness.",
          supporting,
        },
      ],
    });
  assert.throws(() => direct([cue, cue]));
  assert.throws(() => direct([{ ...cue, index: 2 }]));
  t.board = direct([cue]);
  t.board[0].scene.ensemble![0].x = 1500;
  p.assets[2].scene.puppet = { ...scene.puppet!, body: "Small" };
  const result = await produce(
    t,
    3,
    600,
    new AbortController().signal,
    () => {},
    undefined,
    p.assets,
  );
  const shot = result.clips[0].scene;
  assert.equal(shot.ensemble![0].puppet.body, "Tall");
  const reaction = (f: number) =>
    evaluateFrame(shot, f, 1080, 1920).ensemble[0].rig.mood;
  assert.equal(reaction(9), "Shocked");
  assert.equal(reaction(8), "Curious");
  assert.match(trace(result).csv, /e0_1\.foot0/);
  assert.ok(
    stagingQA(result).findings.some(
      (x) => x.code === "unseen-reaction" && x.frame === 9,
    ),
  );
  Object.assign(
    shot,
    planFlight(result.clips, "Story journey", 0, 0, false)[0],
  );
  assert.ok(
    !stagingQA(result).findings.some(
      (x) => x.code === "unseen-reaction" && x.frame === 9,
    ),
  );
  p.timelines = [result];
  assert.deepEqual(
    (await unpack(await pack(p))).timelines[0].clips[0].scene.ensemble,
    JSON.parse(JSON.stringify(shot.ensemble)),
  );
});
test("Dynamic roots exchange momentum, carry children across cuts and survive backwards seeks", () => {
  const ball = {
    id: id(),
    parent: null,
    name: "Ball",
    kind: "Orb" as const,
    hidden: false,
    x: -60,
    y: 0,
    angle: 0,
    scale: 1,
    color: "#888888",
    depth: 0,
    collisionRadius: 15,
    velocity: { x: 180, y: 0, mass: 1 },
  };
  const target = { ...ball, id: id(), x: 0, velocity: { x: 0, y: 0, mass: 1 } };
  const child = {
    ...ball,
    id: id(),
    parent: target.id,
    x: 10,
    velocity: undefined,
    collisionRadius: 0,
  };
  const s = schema.parse({
    ...scene,
    frames: 90,
    world: [ball, target, child],
    gravity: 0,
    restitution: 1,
  });
  const hit = worldAt(s, 10);
  assert.ok(hit[1].x > 20);
  assert.equal(hit[2].x, hit[1].x + 10);
  assert.equal(worldAt(s, 2)[1].x, 0);
  assert.deepEqual(worldAt(s, 10), hit);
  const c = clip(s);
  c.end = 11;
  const next = { ...s, ...continueWorld(c) };
  assert.equal(worldAt(next, 1)[1].x, worldAt(s, 11)[1].x);
  const t = blankProject("Cut").timelines[0];
  t.clips = [c, clip(s)];
  assert.ok(stagingQA(t).findings.some((x) => x.code === "world-jump"));
});
test("Wind-driven scarf is deterministic and can be pinned", () => {
  const s = {
    ...scene,
    puppet: { ...scene.puppet!, neckwear: "Scarf" as const },
    wind: 1,
  };
  const frame = render(s, 36);
  assert.notEqual(frame, render({ ...s, wind: -1 }, 36));
  assert.equal(
    render({ ...s, fabricMotion: 0 }, 36),
    render({ ...s, fabricMotion: 0, wind: -1 }, 36),
  );
  assert.equal(frame, render(s, 36));
});
test("Jacket mesh responds without a scarf and remains pinned when fabric motion is disabled", () => {
  const s = {
    ...scene,
    puppet: {
      ...scene.puppet!,
      jacket: "Trench" as const,
      neckwear: "None" as const,
    },
    wind: 1,
    acting: "Run" as const,
  };
  const shot = render(s, 41);
  assert.notEqual(shot, render({ ...s, wind: -1 }, 41));
  assert.equal(
    render({ ...s, fabricMotion: 0 }, 12),
    render({ ...s, fabricMotion: 0, wind: -1 }, 12),
  );
  assert.equal(shot, render(s, 41));
});
test("Journey clearance catches a moving foreground crossing between keys", () => {
  const s = {
    ...scene,
    frames: 61,
    world: [
      {
        id: id(),
        parent: null,
        name: "Crossing",
        kind: "Orb" as const,
        hidden: false,
        x: -200,
        y: 0,
        angle: 0,
        scale: 1,
        color: "#888888",
        depth: 1,
        collisionRadius: 40,
        driftX: 1200,
      },
    ],
  };
  const path = planFlight([clip(s)], "Story journey", 0, 0, true)[0];
  for (let f = 0; f < 61; f++) {
    const v = flightView({ ...s, ...path }, f, 1080, 1920),
      n = worldAt(s, f)[0];
    assert.ok(Math.hypot(v.x - n.x, v.y - n.y) >= 60 - 1e-6);
  }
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
