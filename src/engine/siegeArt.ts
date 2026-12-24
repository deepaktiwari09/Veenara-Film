import {
  add,
  mul,
  sub,
  unit,
  mix,
  noise,
  clamp,
  breath,
  flightPoint,
  type V,
  type Dragon,
  type Space,
} from "./space";
type Brush = {
  box: (p: V, size: V, color: number, angle?: number, heat?: number) => void;
  ball: (p: V, r: number, c: number, line?: boolean) => void;
  rod: (a: V, b: V, r: number, c: number, line?: boolean) => void;
  face: (a: V, b: V, c: V, color: number) => void;
  shade: (c: number, k: number, h?: number) => number;
};
const rgb = (c: string) => parseInt(c.slice(1), 16);
const ash = 0x191928,
  ivory = 0xffdb96;
export function fortress(
  o: Space["props"][number],
  frame: number,
  collapse: number | undefined,
  damage: number,
  heat: number,
  brush: Brush,
) {
  const { box, ball, rod, face, shade } = brush;
  const [x, y, z] = o.at,
    [a, b, c] = o.size,
    col = rgb(o.color);
  if (collapse !== undefined) {
    const age = (frame - collapse) / 30;
    for (let i = 0; i < 80; i++) {
      const t = Math.max(0, age - 0.28 * noise(i)),
        u = clamp(t / 1.65);
      const dx = (noise(i + 50) - 0.5) * a,
        dz = (noise(i + 77) - 0.5) * c;
      const brick: V = [
        x + dx + u * (noise(i + 32) - 0.5) * 6,
        y +
          Math.max(
            0.12 + noise(i) * 0.36,
            noise(i + 8) * b + t * (1 + noise(i) * 4) - 6 * t * t,
          ),
        z + dz + u * (noise(i + 26) - 0.5) * 13,
      ];
      box(
        brick,
        [0.48 + noise(i), 0.56, 0.83],
        shade(col, 0.68 + noise(i) * 0.48),
        u * i,
        heat,
      );
      if (age < 3 && i % 2 === 0)
        ball(
          [x + dx * 1.4, y + noise(i) * age * 3, z + dz * (1 + age * 2)],
          (0.6 + noise(i) * 1.4) * clamp(3 - age),
          shade(0x817071, 0.65 + noise(i) * 0.55),
        );
    }
    return;
  }
  box([x, y + b / 2, z], [a, b, c], col, 0, heat);
  const home = o.kind === "House",
    tower = o.kind === "Tower";
  const roof = y + b;
  if (o.bells) {
    const pivot: V = [x, roof - 3, z - c * 0.5 - 2.3];
    box(add(pivot, [0, 0.25, 1.45]), [5, 0.5, 3.7], ash);
    const age = frame - (o.bells.findLast((t) => t <= frame) ?? -10000);
    const angle = Math.sin(age * 0.14) * 0.62 * Math.exp(-age / 82);
    const bell = (dx: number, drop: number, dz: number): V =>
      add(pivot, [
        dx * Math.cos(angle) + drop * Math.sin(angle),
        dx * Math.sin(angle) - drop * Math.cos(angle),
        dz,
      ]);
    rod(pivot, bell(0, 1, 0), 0.24, ivory);
    for (let j = 0; j < 8; j++) {
      const r = 1.02 + 0.57 * (j / 7) ** 3;
      const point = (i: number) =>
        bell(
          r * Math.sin((i * Math.PI) / 10),
          1.2 + j * 0.3,
          r * Math.cos((i * Math.PI) / 10),
        );
      for (let i = 0; i < 20; i++)
        rod(
          point(i),
          point(i + 1),
          0.23,
          j === 7 || j === 2 ? 0xffda79 : 0xba692b,
        );
    }
    const end = add(pivot, [
      Math.sin(age * 0.14 - 1) * Math.exp(-age / 82),
      -3.86,
      0,
    ]);
    rod(pivot, end, 0.1, ash);
    ball(end, 0.41, ivory, true);
    if (age < 38)
      for (let i = 0; i < 50; i++) {
        const p = (j: number): V =>
          add(pivot, [
            Math.cos(j * 0.12566) * age * 0.32,
            -2 + Math.sin(j * 0.12566) * age * 0.32,
            -age * 0.11,
          ]);
        rod(p(i), p(i + 1), 0.09, ivory);
      }
  }
  if (!home) {
    for (let j = 1; j < b; j += 1.24)
      box([x, y + j, z], [a + 0.04, 0.075, c + 0.04], shade(col, 0.56));
    box(
      [x, roof - 0.35, z],
      [a + 0.35, 0.64, c + 0.35],
      shade(col, 1.16),
      0,
      heat,
    );
    const n = Math.ceil(a / 2.3);
    for (let i = 0; i < n; i++)
      box(
        [x + a * ((i + 0.5) / n - 0.5), roof + 0.57, z - c / 2 + 0.28],
        [(a / n) * 0.53, 1.16, 0.78],
        col,
      );
    if (c > a)
      for (let j = 1; j < c; j += 2.4)
        for (const side of [-1, 1])
          box(
            [x + side * (a / 2 - 0.25), roof + 0.57, z + j - c / 2],
            [0.78, 1.16, 1.26],
            col,
          );
    for (let j = 1; j < a; j += 3.7)
      box(
        [x + j - a / 2, y + b * 0.48, z - c * 0.5],
        [0.42, b * 0.96, 0.39],
        shade(col, 0.85),
        0,
        heat,
      );
  }
  if (tower || home) {
    const peak: V = [x, roof + (tower ? 6 : 2.5), z],
      corners: V[] = [];
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      corners.push([x + i * (a * 0.5 + 0.48), roof, z + j * (c * 0.5 + 0.48)]);
    for (let j = 0; j < 4; j++)
      face(
        corners[j],
        corners[(j + 1) % 4],
        peak,
        shade(home ? 0xa34339 : 0x294365, 0.7 + j * 0.18),
      );
    for (let j = 1.5; j < b; j += 3.1)
      for (const side of [-1, 1]) {
        const flame = shade(
          0xffb450,
          0.89 + 0.1 * Math.sin(frame * 0.14 + j + x),
        );
        box(
          [x + side * a * 0.23, y + j, z - c / 2 - 0.04],
          [0.56, 1.14, 0.1],
          flame,
        );
        box([x + side * a * 0.5, y + j, z], [0.13, 1.14, 0.56], flame);
      }
    if (home) box([x, y + 1, z - c * 0.5], [1.1, 2, 0.24], ash);
    else {
      const tip = add(peak, [0, 2.7, 0]);
      rod(peak, tip, 0.08, ivory);
      const end = add(tip, [3, -0.56, Math.sin(frame * 0.16 + x) * 0.69]);
      face(tip, end, add(tip, [0, -1.36, 0]), 0xf9a92b);
    }
  }
  if (damage > 0) {
    for (let j = 0; j < 6; j++) {
      let p: V = [x, y + b * 0.52, z - c * 0.5 - 0.06];
      for (let k = 1; k <= 5; k++) {
        const q: V = [
          x + Math.cos(j * 1.047) * a * 0.084 * k + noise(j + k) * 0.36,
          y + b * (0.5 + 0.09 * k * Math.sin(j * 1.047)),
          p[2],
        ];
        rod(p, q, 0.04 + 0.14 * damage, ash);
        p = q;
      }
    }
  }
}
export function wyrm(d: Dragon, f: number, brush: Brush) {
  const { rod, face, ball, shade } = brush,
    body = rgb(d.color),
    wing = rgb(d.wing),
    fire = rgb(d.flame);
  const pos = flightPoint(d, f),
    v = unit(sub(flightPoint(d, f + 1), flightPoint(d, f - 1)));
  const yaw = Math.atan2(v[0], v[2]),
    ca = Math.cos(yaw),
    sa = Math.sin(yaw);
  const flap = Math.sin(f * 0.124 + body),
    scale = d.scale;
  function at(x: number, y: number, z: number): V {
    return add(
      pos,
      mul([ca * x + sa * z, y + v[1] * z * 0.56, ca * z - sa * x], scale),
    );
  }
  const link = (a: V, b: V, r: number, c: number) =>
    rod(a, b, r * scale, c, true);
  const orb = (p: V, r: number, c: number) => ball(p, r * scale, c, true);
  let tail = at(0, 0, -1.4);
  for (let j = 1; j < 16; j++) {
    const q = at(
      Math.sin(j * 0.46 + f * 0.076) * j * 0.097,
      0.07 * j * Math.sin(f * 0.064 + j * 0.24),
      -1.4 - j * 0.62,
    );
    link(tail, q, 0.77 - j * 0.045, body);
    face(tail, q, add(tail, [0, scale * (1.32 - j * 0.072), 0]), wing);
    tail = q;
  }
  link(at(0, 0, -1.5), at(0, 0.1, 1.25), 1.14, body);
  link(at(0, -0.55, -0.75), at(0, -0.45, 1.6), 0.77, shade(ivory, 0.78));
  const attack = breath(d, f);
  for (const side of [-1, 1]) {
    const root = at(side * 0.55, 0.42, 0.8),
      elbow = at(side * 3.3, 1.72 + flap * 1.7, 1.15),
      wrist = at(side * 6.5, 1.55 + flap * 3.6, 1.52);
    const hip = at(side * 0.6, 0.04, -1.83);
    face(root, elbow, hip, shade(wing, 0.77));
    face(elbow, wrist, hip, wing);
    let prev = wrist;
    for (let j = 0; j < 6; j++) {
      const tip = at(
        side * (10.4 - j * 1.48),
        flap * (5.2 - j * 0.69) - 0.25 + Math.cos(f * 0.124 + j * 0.4),
        0.45 - j * 1.32,
      );
      const notch = add(mix(prev, tip, 0.53), mul([0, 0.27, 1], scale * 0.66));
      face(elbow, prev, notch, shade(wing, 0.69 + 0.19 * (j % 2)));
      face(elbow, notch, tip, shade(wing, 1.14));
      link(elbow, tip, 0.075, body);
      prev = tip;
    }
    face(elbow, prev, hip, wing);
    link(root, elbow, 0.31, body);
    link(elbow, wrist, 0.19, body);
    link(wrist, at(side * 6.98, 2.1 + flap * 3.6, 2.3), 0.09, ivory);
    for (const z of [-1.4, 0.9]) {
      const knee = at(side * 1.1, -1.1, z - 0.3),
        foot = at(side * 1.08, -1.63, z - 0.92);
      link(at(side * 0.69, 0, z), knee, 0.34, body);
      link(knee, foot, 0.17, body);
      for (let i = -1; i <= 1; i++)
        link(foot, at(side * 1.08 + i * 0.14, -1.94, z - 0.62), 0.068, ivory);
    }
  }
  let neck = at(0, 0.18, 1);
  for (let j = 1; j <= 7; j++) {
    const q = at(
      0,
      0.18 + Math.sin(j * 0.31) * 1.49 - (attack ? j * 0.26 : 0),
      1 + j * 0.43,
    );
    link(neck, q, 0.88 - j * 0.06, body);
    face(neck, q, add(neck, mul([-0.41 * sa, 1.02, -0.41 * ca], scale)), ivory);
    neck = q;
  }
  const y = 1.42 - (attack ? 1.82 : 0),
    snout = at(0, y - 0.19, 5.47);
  orb(neck, 0.82, body);
  link(neck, snout, 0.52, body);
  link(
    at(0, y - 0.43, 4.21),
    at(0, y - (attack ? 1.06 : 0.62), 5.4),
    0.27,
    wing,
  );
  for (const side of [-1, 1]) {
    link(
      at(side * 0.46, y + 0.34, 3.95),
      at(side * 1.04, y + 1.44, 2.62),
      0.17,
      ivory,
    );
    link(
      at(side * 0.55, y + 0.39, 4.18),
      at(side * 0.74, y + 0.53, 3.69),
      0.18,
      body,
    );
    orb(at(side * 0.64, y + 0.15, 4.36), 0.18, fire);
    orb(at(side * 0.56, y + 0.13, 4.51), 0.084, ash);
    for (let i = 0; i < 4; i++)
      link(
        at(side * 0.35, y - 0.47, 4.67 + 0.24 * i),
        at(side * 0.34, y - 0.74, 4.72 + 0.24 * i),
        0.067,
        ivory,
      );
  }
  if (attack) {
    const start = at(0, y - 0.63, 5.52);
    for (let j = 0; j < 58; j++) {
      const t = j / 58,
        p = mix(start, attack.target, t),
        r = 0.23 + 1.55 * t;
      const q = add(p, [
        Math.sin(f * 0.6 + j) * r * 0.36,
        Math.cos(f * 0.58 - j) * r * 0.42,
        noise(j + f) * r * 0.3,
      ]);
      ball(
        q,
        r * (0.68 + noise(j + f) * 0.5),
        j % 3 === 0 ? 0xfff6b0 : shade(fire, 1.1 + noise(j) * 0.4),
      );
    }
  }
}
