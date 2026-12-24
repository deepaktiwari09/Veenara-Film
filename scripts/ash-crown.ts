import {
  add,
  elevation,
  flightPoint,
  noise,
  type Space,
  type V,
  type Dragon,
} from "../src/engine/space";
import type { Cue3 } from "../src/engine/spatialMix";

export function ashCrown(): Space {
  const w: Space = {
    hill: {
      height: 32,
      toe: -80,
      crest: 0,
      back: 76,
      halfWidth: 42,
      flank: 48,
    },
    groups: [],
    shots: [],
    camera: [],
    titles: [],
    props: [],
    gravity: 9.81,
    wind: [2, 0.1, 0.95],
    moon: [0.18, 0.33, 1],
    sky: "#11162e",
    ground: "#484457",
    fog: "#8385a2",
    horizon: 240,
  };
  const ground = (x: number, z: number, offset = 0): V => [
    x,
    elevation(w, x, z) + offset,
    z,
  ];
  function place(
    kind: Space["props"][number]["kind"],
    at: V,
    size: V,
    color: string,
    strength?: number,
  ) {
    return w.props.push({ kind, at, size, color, strength }) - 1;
  }
  const rock = "#666480",
    stone = "#898199",
    blue = "#2c8ba6",
    red = "#ce5540",
    rotted = "#444765";
  const wall = (
    x: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    hp?: number,
  ) => place("Wall", ground(x, z), [width, height, depth], rock, hp);
  const tower = (x: number, z: number, h: number, b = 6) =>
    place("Tower", ground(x, z), [b, h, b], stone);
  const light = (x: number, y: number, z: number) =>
    place("Beacon", [x, y, z], [0.2, 1.7, 0.2], "#ffb23a");
  wall(0, 6, 16, 10, 4, 144);
  wall(0, 40, 16, 9, 4, 120);
  const west = wall(-24, 6, 32, 10, 4),
    east = wall(24, 6, 32, 10, 4);
  for (const sign of [-1, 1]) {
    for (const x of [11, 38]) tower(sign * x, 6, x === 11 ? 16 : 18);
    for (const z of [22, 54]) wall(39 * sign, z, 2, 10, 32);
    wall(24 * sign, 40, 32, 9, 4);
    tower(sign * 11, 40, 14);
    tower(sign * 38, 40, 16);
    tower(sign * 36, 68, 18);
    for (const z of [15, 24, 33, 48, 58])
      for (const x of [20, 30])
        place(
          "House",
          ground(sign * x, z),
          [6, 4 + noise(x + z) * 4, 6],
          z % 2 ? "#c38f77" : "#a78877",
        );
    for (const z of [12, 32, 45, 62]) light(sign * 13, 32, z);
    for (const x of [12, 19, 32]) light(sign * x, 42, 5);
    for (const z of [-130, -103, -78, -58, -40, -24, -8])
      for (const x of [10, 34]) light(sign * x, elevation(w, x, z), z);
    for (let i = 0; i < 78; i++) {
      const x = sign * (39 + noise(i + 9) * 53),
        z = noise(i + 54) * 231 - 160;
      place("Pine", ground(x, z), [4, 6 + noise(i + 94) * 11, 4], "#192d40");
    }
    for (let j = 0; j < 9; j++)
      place("Tent", ground(sign * (5 + 4 * j), -174), [3.8, 3.7, 5], "#766377");
    tower(11 * sign, 64, 21, 7);
    tower(5 * sign, 68, 25, 6);
  }
  wall(0, 68, 74, 12, 3);
  w.props[tower(0, 63, 31, 7)].bells = [260, 266, 275, 281, 295].map(
    (t) => t * 30,
  );
  type Group = Space["groups"][number];
  function company(
    x: number,
    z: number,
    rows: number,
    columns: number,
    undead: boolean,
    extra: Partial<Group> = {},
  ) {
    const origin = ground(x, z);
    if (extra.deck !== undefined) origin[1] += w.props[extra.deck].size[1];
    w.groups.push({
      origin,
      rows,
      columns,
      spacing: 1.3,
      undead,
      side: undead ? "Hollow" : "High Tor",
      color: undead ? rotted : blue,
      velocity: [0, 0, 0],
      start: 0,
      stop: 0,
      heading: undead ? 0 : 180,
      standard: undead ? 0 : 25,
      ...extra,
    });
  }
  const march = (from: number, to: number, speed: number) => ({
    from: from * 30,
    to: to * 30,
    velocity: [0, 0, speed] as V,
  });
  const route = [
    march(30, 49, 2.45),
    march(60, 104, 1.7),
    march(120, 133, 1.6),
    march(174, 205, 0.76),
    march(217, 222, 2.1),
    march(245, 266, 1.05),
  ];
  company(0, -139, 23, 11, true, { phases: route, fallAt: 282 * 30 });
  company(0, -134, 1, 1, true, {
    name: "Rime",
    role: "Commander",
    color: "#543769",
    phases: [
      march(30, 49, 2.45),
      march(60, 104, 1.7),
      march(120, 130, 1.52),
      march(174, 205, 0.76),
      march(217, 222, 2.1),
      march(245, 262, 0.95),
    ],
    fallAt: 281 * 30,
  });
  for (const s of [-1, 1]) {
    company(s * 23, -130, 15, 14, true, {
      phases: [march(30, 49, 2.22), march(60, 107, 1.58), march(119, 133, 1.1)],
      fallAt: (282 + s) * 30,
    });
    company(s * 23, -103, 4, 14, false, {
      phases: [march(34, 42, -0.85)],
      fallAt: 54 * 30,
      color: red,
    });
    company(s * 24, 6, 1, 14, false, {
      deck: s < 0 ? west : east,
      standard: 6,
    });
    company(s * 17, -23, 3, 9, false, { fallAt: 100 * 30, color: red });
    company(s * 21, 40, 1, 9, false, {
      deck: w.props.findIndex(
        (o) => o.kind === "Wall" && o.at[2] === 40 && o.at[0] === s * 24,
      ),
      standard: 4,
    });
  }
  company(-16, 5.23, 1, 1, false, {
    name: "Mara",
    role: "Commander",
    deck: west,
    standard: 0,
    color: "#db5841",
    signals: [555, 2470, 4300, 4750],
  });
  company(16, 5.08, 1, 1, false, {
    name: "Finn",
    role: "Signal",
    deck: east,
    standard: 1,
    color: "#49b1b4",
    signals: [250, 3440, 6820, 8020],
  });
  company(0, 27, 6, 11, false, {
    fallAt: 212 * 30,
    color: blue,
    phases: [march(191, 196, -1.45)],
  });
  company(0, 54, 6, 11, false, {
    color: "#d58a24",
    phases: [march(249, 255, -0.78)],
  });
  company(-9, 51, 1, 1, false, {
    name: "Sera",
    role: "Commander",
    color: "#ac3754",
    standard: 0,
    signals: [780, 5480, 7740, 8280],
  });
  company(10, 24, 1, 1, false, {
    name: "Tor",
    role: "Commander",
    color: "#3c84a7",
    standard: 0,
    signals: [5680, 6130],
  });
  const path = (rows: [number, number, number, number][]) =>
    rows.map(([t, x, y, z]) => ({ frame: t * 30, p: [x, y, z] as V }));
  const fire = (from: number, to: number, a: V, b: V, power = 19) => ({
    from: from * 30,
    to: to * 30,
    a,
    b,
    power,
  });
  const frost: Dragon = {
    name: "Glasswing",
    scale: 1.32,
    color: "#23335d",
    wing: "#468ac2",
    flame: "#75eeff",
    path: path([
      [0, -90, 69, -132],
      [6, -20, 58, -67],
      [14, 91, 64, -31],
      [34, 121, 40, -138],
      [44, 20, 23, -114],
      [50, -10, 16, -103],
      [56, -37, 13, -98],
      [65, -82, 45, -58],
      [87, -60, 64, -66],
      [100, 8, 36, -29],
      [113, 89, 73, 6],
      [123, 61, 62, 48],
      [136, 35, 61, -44],
      [145, -5, 53, -22],
      [152, -65, 65, -4],
      [160, -45, 61, -47],
      [166, -14, 52, -25],
      [172, 5, 48, -12],
      [180, 68, 68, 13],
      [190, 75, 54, 50],
      [203, 19, 55, 12],
      [215, -55, 60, 20],
      [228, -58, 75, 51],
      [236, -19, 60, 14],
      [242, 5, 53, 24],
      [251, 76, 72, 34],
      [264, 45, 68, 21],
      [272, 10, 58, 27],
      [278, -18, 73, 36],
      [285, -87, 55, 28],
      [300, -210, 38, -92],
    ]),
    attacks: [
      fire(48, 56, [32, 1, -105], [-32, 1, -105]),
      fire(96, 101, [-22, 24, -23], [24, 24, -23]),
      fire(143, 145, [-3, 38, 4], [3, 38, 4], 12),
      fire(168, 173, [-3, 38, 4], [4, 36, 4], 24),
      fire(207, 212, [-7, 33, 23], [7, 33, 23]),
      fire(237, 242, [-2, 37, 38], [2, 37, 38], 20),
    ],
  };
  const ember: Dragon = {
    name: "Copper",
    scale: 1.08,
    color: "#923937",
    wing: "#ea702c",
    flame: "#ff9520",
    path: path([
      [0, 116, 90, 121],
      [25, 5, 80, 74],
      [32, -91, 61, 8],
      [53, -98, 74, -60],
      [68, -19, 43, -64],
      [79, 22, 40, -52],
      [88, 91, 76, 22],
      [104, 56, 69, 57],
      [112, 13, 67, 9],
      [119, -48, 61, -14],
      [142, -114, 75, -77],
      [158, -78, 77, 67],
      [177, 89, 73, 52],
      [191, 35, 69, 5],
      [202, -5, 56, 15],
      [214, -94, 68, 22],
      [223, -30, 67, 13],
      [231, 24, 72, 10],
      [244, 103, 75, 76],
      [257, 69, 76, 4],
      [267, 5, 62, 5],
      [273, -21, 62, 18],
      [278, -12, 55, 30],
      [282, 8, 51, 34],
      [288, 37, 71, 52],
      [300, -32, 79, 38],
    ]),
    attacks: [
      fire(71, 76, [-9, 10, -58], [8, 14, -46]),
      fire(115, 119, [26, 29, -10], [18, 29, -10]),
      fire(195, 199, [4, 33, 12], [-6, 33, 12]),
      fire(278, 283, [-2, 33, 47], [3, 33, 47], 28),
    ],
  };
  w.dragons = [frost, ember];
  function volley(
    t: number,
    x: number,
    z: number,
    dx: number,
    dz: number,
    n: number,
    spread = 7,
  ) {
    for (let i = 0; i < n; i++) {
      const a = ground(x + spread * (noise(i + 9) - 0.5), z, 11.7),
        b = ground(dx + spread * (noise(i + 22) - 0.5), dz + noise(i) * 5, 0);
      const dt = 2.35;
      w.shots.push({
        at: t * 30 + i * 12,
        origin: a,
        velocity: [
          (b[0] - a[0]) / dt,
          (b[1] - a[1]) / dt + 4.905 * dt,
          (b[2] - a[2]) / dt,
        ],
        radius: 0.16,
        power: 6 + noise(i) * 3,
        color: "#ff832a",
      });
    }
  }
  volley(36, -21, 3, -23, -115, 10);
  volley(41, 24, 3, 23, -108, 9);
  volley(79, 19, 3, 0, -51, 11);
  volley(91, -21, 3, -23, -35, 9);
  volley(104, 21, 3, 22, -16, 11);
  volley(124, 18, 3, 2, -11, 12);
  volley(149, -22, 3, -22, -6, 10);
  volley(177, 19, 37, 0, 9, 12);
  volley(201, -22, 37, -1, 23, 11);
  volley(223, 21, 37, 1, 33, 12);
  volley(250, 12, 62, 0, 41, 9);
  volley(264, -12, 62, 0, 50, 8);
  function shot(sec: number, a: V, b: V, c: V, d: V = b, fov = 51) {
    w.camera.push(
      { frame: sec * 30, eye: a, look: b, fov },
      { frame: (sec + 5) * 30 - 1, eye: c, look: d, fov },
    );
  }
  function portrait(t: number, x: number, y: number, z: number, sign = 1) {
    if (y === 42) {
      x = Math.sign(x) * 16;
      shot(
        t,
        [x + 0.9, y + 2.25, z - 4.3],
        [x, y + 1.62, z],
        [x - 0.64, y + 1.96, z - 3],
        [x, y + 1.67, z],
        42,
      );
      return;
    }
    shot(
      t,
      [x - 1.25 * sign, y + 1.73, z - 3.85 * sign],
      [x, y + 1.49, z],
      [x + 0.64 * sign, y + 1.62, z - 2.9 * sign],
      [x, y + 1.58, z],
      44,
    );
  }
  function fly(t: number, d: Dragon, offset: V, end: V, lens = 52) {
    const p = flightPoint(d, t * 30),
      q = flightPoint(d, t * 30 + 149);
    shot(t, add(p, offset), p, add(q, end), q, lens);
  }
  shot(0, [-55, 21, -111], [0, 34, 0], [-25, 42, -74], [0, 41, 14], 56);
  shot(5, [37, 72, -40], [0, 41, 23], [57, 64, 7], [0, 40, 38], 60);
  portrait(10, 14, 42, 5.08);
  shot(15, [-9, 8, -118], [0, 1, -141], [5, 4, -128], [0, 1, -141]);
  portrait(20, 0, 0, -134, -1);
  portrait(25, -14, 42, 5.23);
  shot(30, [9, 2, -122], [0, 1, -137], [-4, 3, -114], [0, 1, -126]);
  shot(35, [-46, 19, -86], [-20, 1, -111], [-22, 10, -93], [-23, 1, -110], 58);
  shot(40, [-17, 5, -100], [-23, 1, -110], [-31, 5, -107], [-23, 1, -109], 59);
  fly(45, frost, [-6, -4, 23], [13, 1, 16]);
  shot(50, [25, 8, -94], [15, 3, -105], [-22, 8, -91], [-18, 2, -105], 63);
  shot(55, [-31, 5, -99], [-23, 1, -105], [-16, 4, -98], [-24, 1, -108]);
  shot(60, [1, 14, -66], [0, 1, -96], [24, 15, -62], [0, 1, -88], 60);
  shot(65, [14, 6, -82], [0, 2, -83], [11, 11, -72], [0, 3, -79]);
  fly(70, ember, [16, 1, 13], [-6, 2, 21]);
  shot(75, [-12, 16, -45], [0, 11, -59], [15, 21, -41], [0, 13, -56], 56);
  shot(80, [16, 38, -25], [0, 16, -54], [-8, 35, -15], [0, 19, -49], 53);
  shot(85, [62, 17, -53], [22, 12, -50], [53, 22, -36], [23, 16, -42], 41);
  shot(90, [-32, 29, -22], [-22, 17, -39], [-10, 31, -23], [-23, 19, -35], 53);
  shot(95, [27, 40, -9], [0, 25, -23], [-18, 36, -12], [-10, 24, -23], 62);
  shot(100, [-12, 28, -29], [0, 27, -19], [6, 27, -27], [0, 28, -16], 57);
  shot(105, [12, 51, 1], [21, 29, -21], [31, 45, -5], [22, 27, -17], 52);
  fly(110, ember, [5, 6, -20], [-10, 2, -17]);
  shot(115, [29, 34, -20], [21, 30, -11], [14, 35, -20], [23, 30, -11], 59);
  shot(120, [-13, 38, -3], [0, 26, -16], [9, 39, -5], [0, 29, -13], 60);
  shot(125, [17, 37, -3], [0, 30, -8], [5, 39, 1], [0, 31, -5], 56);
  shot(130, [-17, 35, -12], [0, 36, 5], [1, 37, -13], [0, 36, 5], 61);
  portrait(135, -14, 42, 5.23);
  shot(140, [21, 56, -23], [0, 45, -4], [13, 49, -13], [0, 39, 4], 59);
  shot(145, [7, 34, -7], [0, 37, 4], [-5, 36, -5], [0, 37, 4], 55);
  shot(150, [-33, 43, -11], [-22, 32, 0], [-13, 39, -8], [-22, 32, 1], 60);
  portrait(155, 14, 42, 5.08);
  fly(160, frost, [17, 1, 16], [4, -2, 17], 58);
  shot(165, [-21, 47, -21], [0, 39, 3], [-9, 43, -16], [0, 37, 4], 59);
  shot(170, [8, 40, -9], [0, 36, 6], [-6, 38, -5], [0, 35, 7], 66);
  shot(175, [2, 36, 18], [0, 34, 5], [-6, 36, 15], [0, 34, 7], 57);
  shot(180, [12, 52, 23], [0, 34, 9], [0, 55, 17], [0, 33, 7], 65);
  portrait(185, 10, 32, 24);
  shot(190, [-13, 40, 14], [0, 34, 21], [-9, 37, 12], [0, 33, 19], 54);
  shot(195, [9, 42, 21], [0, 34, 13], [-8, 41, 19], [-3, 33, 15], 61);
  shot(200, [-8, 39, 28], [0, 34, 21], [-5, 37, 25], [0, 34, 21], 58);
  shot(205, [10, 44, 31], [0, 34, 21], [-8, 43, 32], [0, 34, 21], 64);
  shot(210, [14, 38, 20], [0, 33, 22], [7, 36, 28], [0, 33, 22], 62);
  shot(215, [-9, 36, 35], [0, 33, 24], [8, 39, 35], [0, 33, 26], 57);
  fly(220, ember, [12, 3, 18], [-9, 1, 14]);
  shot(225, [12, 49, 35], [0, 34, 32], [-8, 49, 37], [0, 33, 31], 62);
  portrait(230, -9, 32, 51);
  shot(235, [18, 58, 13], [0, 45, 32], [11, 48, 24], [0, 38, 39], 63);
  shot(240, [-8, 39, 28], [0, 36, 40], [4, 37, 29], [0, 35, 40], 65);
  shot(245, [-4, 36, 49], [0, 34, 38], [6, 38, 51], [0, 34, 41], 55);
  shot(250, [17, 54, 49], [0, 33, 41], [0, 49, 53], [0, 34, 43], 61);
  portrait(255, -9, 32, 51);
  shot(260, [-5, 55, 47], [0, 58, 57], [2, 58, 50], [0, 58, 57], 51);
  fly(265, ember, [-16, 4, 20], [11, 2, 18]);
  shot(270, [-9, 45, 53], [0, 34, 47], [8, 40, 56], [0, 34, 48], 56);
  shot(275, [24, 57, 18], [0, 48, 38], [13, 52, 30], [0, 42, 46], 63);
  shot(280, [-11, 42, 53], [0, 34, 47], [6, 39, 55], [0, 33, 47], 62);
  shot(285, [10, 39, 36], [0, 33, 43], [-6, 44, 34], [0, 33, 42], 60);
  portrait(290, -9, 32, 51);
  shot(295, [-7, 55, -21], [0, 40, 34], [59, 85, -83], [0, 33, 16], 56);
  const cue = (a: number, b: number, text: string, speaker?: string) =>
    w.titles!.push({ from: a * 30, to: b * 30, text, speaker });
  cue(0, 5, "ASH CROWN     /     THE SIEGE OF HIGH TOR");
  cue(6, 10, "The last kingdom above the frost line.");
  cue(10, 15, "Captain. The dead are on the road.", "Finn");
  cue(16, 20, "THE SALT FLATS    /    SOUTH OF THE KEEP");
  cue(20, 25, "Give me the bell, and I leave your city standing.", "Rime");
  cue(
    25,
    30,
    "You said that to my brother. Now he marches beside you.",
    "Mara",
  );
  cue(31, 35, "THE OUTRIDERS");
  cue(38, 41, "Fire across their front!");
  cue(46, 50, "Glasswing. Get down!");
  cue(55, 60, "The red guard never made it back.");
  cue(61, 65, "THE ASCENT    /    SOUTH FACE");
  cue(68, 72, "A second shadow crossed the road.");
  cue(76, 80, "Copper had come home.");
  cue(86, 90, "EAST SPUR");
  cue(91, 95, "WEST SPUR");
  cue(105, 109, "From the parapet, every torch looked like a star.");
  cue(115, 120, "Then the stars began to go out.");
  cue(125, 129, "THE OUTER CURTAIN");
  cue(135, 140, "Hold your fire. Wait for the blue one to turn.", "Mara");
  cue(146, 150, "The first strike split the stone.");
  cue(155, 160, "The mortar is falling out. I can see through it!", "Finn");
  cue(166, 169, "Clear the wall!");
  cue(176, 180, "THE BREACH");
  cue(185, 190, "Make them fight for every step to the bell.", "Tor");
  cue(193, 196, "THE MARKET SQUARE");
  cue(201, 204, "Close ranks!");
  cue(215, 220, "Only the inner wall stood between Rime and the bell.");
  cue(225, 229, "THE LAST COURT");
  cue(230, 235, "He wants the bell because he fears its voice.", "Sera");
  cue(241, 245, "The inner wall gave way.");
  cue(255, 260, "One strike for every name we lost.", "Sera");
  cue(266, 270, "Copper heard the first note.");
  cue(275, 278, "The second reached the crown.");
  cue(284, 289, "When the crown went dark, the dead lay still.");
  cue(290, 295, "Leave the road open. Our people are coming home.", "Sera");
  cue(296, 300, "HIGH TOR    /    THE FIRST MORNING");
  return w;
}
export function siegeSound(
  w: Space,
  sound: (
    frame: number,
    source: string,
    bus: string,
    gain: number,
    pan: number,
    rate?: number,
  ) => void,
  cues: Cue3[],
) {
  for (const c of cues) if (c.bus === "Impact") c.gain *= 0.72;
  for (let f = 0; f < 9000; f += 158) {
    sound(
      f,
      "Storm - Rolling Thunder",
      "Valley",
      0.29 + noise(f) * 0.14,
      noise(f + 3) - 0.5,
      0.78 + 0.23 * noise(f + 29),
    );
    if (f % 316 === 0)
      sound(
        f,
        "Storm - Thunderclap in Rain",
        "Valley",
        0.16,
        noise(f) - 0.5,
        0.68,
      );
  }
  for (const d of w.dragons ?? [])
    for (const a of d.attacks) {
      sound(
        a.from - 10,
        "Storm - Thunder Crack",
        "Flight",
        0.39,
        d.name === "Copper" ? -0.4 : 0.4,
        0.75,
      );
      sound(a.from, "Whoosh 4", "Flight", 0.7, 0, 0.5);
    }
  for (const sec of [
    5, 31, 45, 50, 70, 75, 110, 115, 140, 163, 169, 195, 205, 220, 230, 237,
    265, 270, 276, 280, 296,
  ]) {
    for (let j = 0; j < 3; j++)
      sound(
        sec * 30 + 49 * j,
        "Whoosh 3",
        "Flight",
        0.27,
        (j - 1) * 0.45,
        0.47,
      );
  }
  for (const sec of [144, 168, 170, 237, 239.5, 281]) {
    sound(sec * 30, "Moving Stone", "Impact", 0.49, -0.16, 0.81);
    sound(sec * 30, "Glass Breaking", "Impact", 0.26, 0.24, 0.64);
  }
  for (const sec of [10, 28, 58, 134, 184, 260, 266, 275, 281, 295])
    sound(sec * 30, "Bell Ring", "Signals", 0.65, 0.1, 0.55);
}
