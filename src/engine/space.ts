import { z } from "zod";
const number = z.number().min(-1000).max(1000);
const vector = z.tuple([number, number, number]);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const time = z.int().min(0).max(17999);
export const spaceSchema = z.strictObject({
  horizon: z.number().min(60).max(600).optional(),
  ceasefire: time.optional(),
  river: z
    .strictObject({
      z: number,
      width: z.number().positive(),
      crossings: z.array(z.tuple([number, z.number().positive()])).max(32),
    })
    .optional(),
  titles: z
    .array(
      z.strictObject({
        from: time,
        to: time,
        text: z.string().max(96),
        speaker: z.string().max(48).optional(),
      }),
    )
    .max(1024)
    .optional(),
  bodies: z
    .array(
      z.strictObject({
        origin: vector,
        velocity: vector,
        radius: z.number().min(0.08).max(4),
        mass: z.number().min(0.05).max(500),
        bounce: z.number().min(0).max(1),
        color,
      }),
    )
    .max(96)
    .optional(),
  camera: z
    .array(
      z.strictObject({
        frame: time,
        eye: vector,
        look: vector,
        fov: z.number().min(20).max(110),
      }),
    )
    .min(1)
    .max(256)
    .refine(
      (keys) => keys.every((k, i) => !i || k.frame > keys[i - 1].frame),
      "Camera frames must increase",
    ),
  groups: z
    .array(
      z.strictObject({
        origin: vector,
        velocity: vector,
        rows: z.int().min(1).max(64),
        columns: z.int().min(1).max(64),
        spacing: z.number().min(0.75).max(10),
        color,
        heading: number,
        standard: z.int().min(0).max(256),
        side: z.string().min(1).max(48).optional(),
        name: z.string().min(1).max(48).optional(),
        role: z.enum(["Commander", "Signal", "Guard"]).optional(),
        signals: z.array(time).max(64).optional(),
        addressUntil: time.optional(),
        start: time,
        stop: time,
      }),
    )
    .max(64)
    .refine(
      (g) => g.reduce((n, a) => n + a.rows * a.columns, 0) <= 1200,
      "Maximum 1200 performers",
    ),
  props: z
    .array(
      z.strictObject({
        at: vector,
        size: vector.refine((v) => v.every((n) => n > 0)),
        color,
        kind: z.enum(["Block", "Pine", "Tent", "Beacon", "Gate"]),
      }),
    )
    .max(512),
  shots: z
    .array(
      z.strictObject({
        at: time,
        origin: vector,
        velocity: vector,
        radius: z.number().min(0.04).max(2),
        power: z.number().min(0).max(30),
        color,
      }),
    )
    .max(128),
  gravity: z.number().min(0).max(40),
  wind: vector,
  moon: vector,
  sky: color,
  ground: color,
  fog: color,
});
export type Space = z.infer<typeof spaceSchema>;
export type V = [number, number, number];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: V) => Math.sqrt(dot(a, a));
export const unit = (a: V) => mul(a, 1 / (len(a) || 1));
export const mix = (a: V, b: V, t: number) => add(a, mul(sub(b, a), t));
export const clamp = (x: number, lo = 0, hi = 1) =>
  Math.max(lo, Math.min(hi, x));
export function noise(i: number) {
  const n = Math.sin(i * 137.59 + 17) * 13471.32;
  return n - Math.floor(n);
}
export function lens(s: Space, f: number, w: number, h: number) {
  const keys = s.camera;
  const i = Math.max(
      0,
      keys.findLastIndex((k) => k.frame <= f),
    ),
    a = keys[i],
    b = keys[i + 1] ?? a;
  const t = clamp((f - a.frame) / Math.max(1, b.frame - a.frame)),
    u = t * t * (3 - 2 * t);
  const eye = mix(a.eye, b.eye, u),
    look = mix(a.look, b.look, u);
  const dir = sub(look, eye),
    forward = len(dir) < 0.00001 ? ([0, 0, 1] as V) : unit(dir);
  const right = unit(
      cross(Math.abs(forward[1]) > 0.99999 ? [0, 0, 1] : [0, 1, 0], forward),
    ),
    up = cross(forward, right);
  const scale =
    (h * 0.5) / Math.tan(((a.fov + (b.fov - a.fov) * u) * Math.PI) / 360);
  function project(p: V): V {
    const d = sub(p, eye),
      z = dot(d, forward),
      k = scale / Math.max(0.025, z);
    return [w / 2 + k * dot(d, right), h / 2 - k * dot(d, up), z];
  }
  return { eye, forward, right, up, scale, project };
}
type Person = {
  p: V;
  v: V;
  group: number;
  id: number;
  hit: number;
  fight: number;
  flag: boolean;
  yaw: number;
};
type Shot = { p: V; v: V; id: number };
export type Event3 = {
  p: V;
  frame: number;
  id: number;
  kind: "launch" | "burst" | "clash" | "step";
  power: number;
};
type State = {
  people: Person[];
  shots: Shot[];
  bodies: Shot[];
  events: Event3[];
};
function spawn(s: Space): State {
  const people: Person[] = [];
  s.groups.forEach((a, group) => {
    const t = (a.heading * Math.PI) / 180;
    for (let j = 0; j < a.columns * a.rows; j++) {
      const x = ((j % a.columns) - (a.columns - 1) / 2) * a.spacing,
        z = -Math.floor(j / a.columns) * a.spacing;
      people.push({
        group,
        id: people.length,
        flag: !!a.standard && j % a.standard === 0,
        p: add(a.origin, [
          x * Math.cos(t) + z * Math.sin(t),
          0,
          z * Math.cos(t) - x * Math.sin(t),
        ]),
        v: [0, 0, 0],
        hit: -100,
        fight: -100,
        yaw: t,
      });
    }
  });
  return {
    people,
    shots: [],
    bodies: (s.bodies ?? []).map((b, id) => ({
      p: b.origin,
      v: b.velocity,
      id,
    })),
    events: [],
  };
}
function advanceBodies(s: Space, previous: Shot[], people: Person[]) {
  const bodies = previous.map((b) => ({
    ...b,
    p: [...b.p] as V,
    v: [...b.v] as V,
  }));
  if (!bodies.length) return bodies;
  const specs = s.bodies!;
  const steps = Math.min(
    48,
    Math.max(
      4,
      ...bodies.map((b) => Math.ceil(len(b.v) / 30 / specs[b.id].radius)),
    ),
  );
  const dt = 1 / (steps * 30);
  for (let t = 0; t < steps; t++) {
    for (const b of bodies) {
      b.v[1] -= s.gravity * dt;
      b.p = add(b.p, mul(b.v, dt));
    }
    for (const b of bodies) {
      const { radius: r, bounce, mass } = specs[b.id];
      function resolve(
        other: V,
        velocity: V,
        R: number,
        M: number,
        e: number,
        move?: V,
      ) {
        const d = sub(b.p, other),
          distance = len(d);
        if (distance >= r + R) return;
        const n: V = distance ? mul(d, 1 / distance) : [1, 0, 0];
        const push = r + R - distance,
          fraction = M / (mass + M);
        const impulse = -(1 + e) * Math.min(0, dot(sub(b.v, velocity), n));
        for (let k = 0; k < 3; k++) {
          b.p[k] += push * fraction * n[k];
          if (move) move[k] -= push * (1 - fraction) * n[k];
          b.v[k] += impulse * fraction * n[k];
          velocity[k] -= impulse * (1 - fraction) * n[k];
        }
      }
      for (let j = 0; j < b.id; j++) {
        const a = bodies[j],
          spec = specs[j];
        resolve(
          a.p,
          a.v,
          spec.radius,
          spec.mass,
          Math.min(bounce, spec.bounce),
          a.p,
        );
      }
      for (const a of people) {
        if (Math.abs(a.p[0] - b.p[0]) > r + 0.34) continue;
        resolve(
          [a.p[0], clamp(b.p[1], a.p[1] + 0.34, a.p[1] + 1.66), a.p[2]],
          a.v,
          0.34,
          70,
          bounce,
          a.p,
        );
        a.p[1] = Math.max(0, a.p[1]);
      }
      for (const o of s.props)
        if (solid(b.p, o, r)) {
          const center = add(o.at, [0, o.size[1] / 2, 0]),
            delta = sub(b.p, center);
          const margin = delta.map((v, k) => o.size[k] / 2 + r - Math.abs(v));
          const axis = margin.indexOf(Math.min(...margin)),
            side = Math.sign(delta[axis]) || 1;
          b.p[axis] += margin[axis] * side;
          if (b.v[axis] * side < 0) b.v[axis] *= -bounce;
        }
      if (b.p[1] < r) {
        b.p[1] = r;
        b.v[1] = Math.abs(b.v[1]) < 0.12 ? 0 : Math.abs(b.v[1]) * bounce;
        b.v[0] *= 1 - 2 * dt;
        b.v[2] *= 1 - 2 * dt;
      }
    }
  }
  return bodies;
}
function solid(p: V, o: Space["props"][number], r: number) {
  const d = sub(p, o.at);
  if (
    o.kind === "Gate" &&
    Math.abs(d[0]) < o.size[0] * 0.34 - r &&
    d[1] + r < o.size[1] * 0.75
  )
    return false;
  return (
    Math.abs(d[0]) < o.size[0] / 2 + r &&
    d[1] > -r &&
    d[1] < o.size[1] + r &&
    Math.abs(d[2]) < o.size[2] / 2 + r
  );
}
function scenery(s: Space) {
  const tiles = new Map<string, Space["props"]>();
  return (p: V) => {
    const x = Math.floor(p[0] / 8) * 8,
      z = Math.floor(p[2] / 8) * 8,
      key = x + ":" + z;
    let list = tiles.get(key);
    if (!list) {
      list = s.props.filter(
        (o) =>
          Math.abs(o.at[0] - x - 4) < 4.35 + o.size[0] / 2 &&
          Math.abs(o.at[2] - z - 4) < 4.35 + o.size[2] / 2,
      );
      tiles.set(key, list);
    }
    return list;
  };
}
function step(
  s: Space,
  old: State,
  f: number,
  near: ReturnType<typeof scenery>,
): State {
  const events = old.events.filter(
    (e) => e.kind !== "step" && e.frame >= f - 65,
  );
  const people = old.people.map((a) => {
    const g = s.groups[a.group],
      run = f >= g.start && f < g.stop && f - a.hit > 30 && f - a.fight > 16;
    const v: V = [a.v[0] * 0.91, a.v[1] - s.gravity / 30, a.v[2] * 0.91];
    const p = add(a.p, mul(run ? add(v, g.velocity) : v, 1 / 30));
    if (p[1] <= 0) {
      p[1] = 0;
      v[1] = 0;
    }
    if (run && p[1] === 0 && len(g.velocity) > 0.1 && (f + a.id * 7) % 10 === 0)
      events.push({ p: [...p], id: a.id, frame: f, kind: "step", power: 1 });
    const yaw =
      g.addressUntil !== undefined && f < g.addressUntil + 30
        ? (g.heading * Math.PI) / 180 +
          Math.PI * clamp((g.addressUntil + 29 - f) / 30)
        : a.yaw;
    return { ...a, p, v, yaw };
  });
  // Spatial hash on the ground plane; vertical capsule overlap is tested separately.
  for (let pass = 0; pass < 5; pass++) {
    let corrected = false;
    const cells = new Map<number, Person[]>();
    for (const a of people) {
      const p = a.p;
      for (const o of near(p))
        if (
          Math.abs(p[0] - o.at[0]) < o.size[0] / 2 + 0.34 &&
          Math.abs(p[2] - o.at[2]) < o.size[2] / 2 + 0.34 &&
          p[1] + 1.8 > o.at[1] &&
          p[1] < o.at[1] + o.size[1]
        ) {
          if (
            o.kind === "Gate" &&
            Math.abs(p[0] - o.at[0]) < o.size[0] * 0.34 - 0.34 &&
            p[1] + 1.8 < o.at[1] + o.size[1] * 0.75
          )
            continue;
          const dx = p[0] - o.at[0],
            dz = p[2] - o.at[2];
          corrected = true;
          const x = o.size[0] / 2 + 0.34 - Math.abs(dx),
            z = o.size[2] / 2 + 0.34 - Math.abs(dz);
          if (x < z) p[0] += (Math.sign(dx) || 1) * x;
          else p[2] += (Math.sign(dz) || 1) * z;
        }
      const key = Math.floor(p[0]) * 1000000 + Math.floor(p[2]);
      for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++) {
          const bucket = cells.get(key + x * 1000000 + z);
          if (!bucket) continue;
          for (const b of bucket) {
            const dx = p[0] - b.p[0],
              dz = p[2] - b.p[2],
              d = Math.sqrt(dx * dx + dz * dz);
            if (d > 0.94 || Math.abs(p[1] - b.p[1]) > 1.8) continue;
            const nx = d ? dx / d : 1,
              nz = d ? dz / d : 0,
              push = Math.max(0, 0.89 - d) * 0.51;
            if (push > 0) corrected = true;
            p[0] += nx * push;
            p[2] += nz * push;
            b.p[0] -= nx * push;
            b.p[2] -= nz * push;
            const impulse =
              Math.max(0, (b.v[0] - a.v[0]) * nx + (b.v[2] - a.v[2]) * nz) *
              0.62;
            a.v[0] += impulse * nx;
            a.v[2] += impulse * nz;
            b.v[0] -= impulse * nx;
            b.v[2] -= impulse * nz;
            if (
              (s.groups[a.group].side ?? a.group) !==
                (s.groups[b.group].side ?? b.group) &&
              f < (s.ceasefire ?? Infinity) &&
              f - Math.max(a.fight, b.fight) > 16 &&
              f - Math.max(a.hit, b.hit) > 22
            ) {
              a.fight = b.fight = f;
              a.yaw = Math.atan2(-nx, -nz);
              b.yaw = Math.atan2(nx, nz);
              a.v[0] += 0.32 * nx;
              a.v[2] += 0.32 * nz;
              b.v[0] -= 0.32 * nx;
              b.v[2] -= 0.32 * nz;
              events.push({
                p: add(mix(p, b.p, 0.5), [0, 1.25, 0]),
                frame: f,
                id: a.id,
                kind: "clash",
                power: 1,
              });
            }
          }
        }
      const bucket = cells.get(key) ?? [];
      bucket.push(a);
      cells.set(key, bucket);
    }
    if (!corrected) break;
  }
  const bodies = advanceBodies(s, old.bodies, people);
  const shots: Shot[] = [];
  s.shots.forEach((a, id) => {
    if (a.at === f) {
      shots.push({ id, p: [...a.origin], v: [...a.velocity] });
      events.push({
        p: a.origin,
        frame: f,
        id,
        kind: "launch",
        power: a.power,
      });
    }
  });
  for (const prev of old.shots) {
    const { id } = prev,
      o = s.shots[id],
      r = o.radius;
    const steps = Math.min(
      256,
      Math.max(1, Math.ceil(len(prev.v) / 30 / Math.max(0.08, r))),
    );
    let p = prev.p,
      v = prev.v,
      hit = false;
    for (let j = 0; j < steps && !hit; j++) {
      const dt = 1 / (30 * steps);
      v = add(v, [0, -s.gravity * dt, 0]);
      p = add(p, mul(v, dt));
      hit =
        p[1] <= r ||
        s.props.some((b) => solid(p, b, r)) ||
        bodies.some((b) => len(sub(b.p, p)) <= r + s.bodies![b.id].radius) ||
        people.some((a) => {
          const dx = a.p[0] - p[0],
            dz = a.p[2] - p[2],
            dy = p[1] - a.p[1];
          return dy >= -r && dy < 2 + r && dx * dx + dz * dz < (0.34 + r) ** 2;
        });
    }
    if (!hit) {
      shots.push({ id, p, v });
      continue;
    }
    events.push({ p, id, frame: f, kind: "burst", power: o.power });
    for (const b of bodies) {
      const d = sub(b.p, p);
      b.v = add(
        b.v,
        mul(unit(d), o.power / (1 + dot(d, d)) / s.bodies![b.id].mass),
      );
    }
    for (const a of people) {
      const d = sub(add(a.p, [0, 0.9, 0]), p),
        force = o.power / (1 + dot(d, d) * 0.4);
      if (force < 0.45) continue;
      a.v = add(a.v, mul(unit([d[0], Math.max(0.65, d[1]), d[2]]), force));
      a.v[1] = Math.min(a.v[1], 6.25);
      if (force > 2) a.hit = f;
    }
  }
  return { people, shots, events, bodies };
}
let cache:
  | {
      key: string;
      states: Map<number, State>;
      near: ReturnType<typeof scenery>;
    }
  | undefined;
export function sequence3(s: Space, start = 0, previous = spawn(s)) {
  const near = scenery(s);
  return () => (previous = step(s, previous, start++, near));
}
export function simulate3(s: Space, frame: number) {
  if (!Number.isFinite(frame) || frame < 0 || frame > 17999)
    throw RangeError("Invalid XYZ source frame");
  const key = JSON.stringify([
    s.groups,
    s.props,
    s.shots,
    s.gravity,
    s.bodies,
    s.ceasefire,
  ]);
  if (cache?.key !== key)
    cache = { key, states: new Map([[-1, spawn(s)]]), near: scenery(s) };
  const states = cache.states;
  let i = Math.max(0, Math.floor(frame));
  while (!states.has(i)) i--;
  let state = states.get(i)!;
  while (i < Math.floor(frame)) {
    state = step(s, state, ++i, cache.near);
    if (i % 30 === 0 || i === Math.floor(frame)) states.set(i, state);
    if (i > 0 && (i - 1) % 30 !== 0) states.delete(i - 1);
    // Keep sparse checkpoints across the whole take as well as recent frames.
    if (states.size > 48) {
      const keys = [...states.keys()].filter((k) => k >= 0 && k !== i);
      states.delete(keys.find((k) => k % 150 !== 0) ?? keys[0]);
    }
  }
  return state;
}
export function listen(s: Space, e: Event3) {
  const c = lens(s, e.frame, 1, 1),
    r = sub(e.p, c.eye),
    distance = len(r);
  return {
    pan: dot(unit(r), c.right),
    distance,
    gain: 1 / (1 + distance * 0.14),
    delay: distance / 343,
  };
}
