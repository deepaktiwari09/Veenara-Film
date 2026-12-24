import {
  add,
  sub,
  mul,
  dot,
  unit,
  len,
  clamp,
  noise,
  lens,
  simulate3,
  groundRay,
  elevation,
  drive,
  breath,
  flightPoint,
  type Space,
  type V,
} from "./space";
import { banner } from "./fabric3";
import { fortress, wyrm } from "./siegeArt";
const rgb = (s: string) => parseInt(s.slice(1), 16);
const ink = 0x171627,
  gold = 0xffb849;
const channel = (n: number) => (n < 0 ? 0 : n > 255 ? 255 : n | 0);
const pack = (r: number, g: number, b: number) =>
  (channel(r) << 16) | (channel(g) << 8) | channel(b);
function blend(a: number, b: number, t: number) {
  const u = 1 - t;
  return pack(
    (a >> 16) * u + (b >> 16) * t,
    ((a >> 8) & 255) * u + ((b >> 8) & 255) * t,
    (a & 255) * u + (b & 255) * t,
  );
}
function shade(c: number, k: number, hot = 0) {
  return pack(
    (c >> 16) * k + hot * 112,
    ((c >> 8) & 255) * k + hot * 48,
    (c & 255) * k + hot * 9,
  );
}
export function raster3(
  s: Space,
  f: number,
  w: number,
  h: number,
  state = simulate3(s, f),
) {
  const cam = lens(s, f, w, h),
    { eye, scale, project } = cam;
  const depth = new Float32Array(w * h).fill(Infinity),
    pixels = new Uint32Array(w * h);
  const fog = rgb(s.fog),
    ground = rgb(s.ground),
    sky = rgb(s.sky),
    moon = unit(s.moon);
  const lights: { p: V; k: number }[] = [],
    glows: { p: V; r: number; k: number }[] = [];
  for (const b of s.props)
    if (b.kind === "Beacon") {
      const p = add(b.at, [0, b.size[1], 0]);
      lights.push({ p, k: 1.5 + 0.23 * Math.sin(f * 0.77 + p[0]) });
      glows.push({ p, r: 1.6, k: 0.6 });
    }
  const effects = state.events.filter(
    (e) => e.kind === "burst" || (e.kind === "clash" && f - e.frame < 6),
  );
  for (const e of effects)
    if (e.kind === "burst") {
      const age = f - e.frame;
      lights.push({
        p: add(e.p, [0, 1, 0]),
        k: e.power * 1.45 * Math.exp(-age / 9),
      });
      glows.push({
        p: add(e.p, [0, 0.8 + age * 0.05, 0]),
        r: 4,
        k: 1.65 * Math.exp(-age / 14),
      });
    }
  for (const a of state.shots) glows.push({ p: a.p, r: 0.95, k: 0.85 });
  const flyers = (s.dragons ?? []).filter(
    (d) => f >= d.path[0].frame && f <= d.path.at(-1)!.frame,
  );
  for (const d of flyers) {
    const strike = breath(d, f);
    if (strike) {
      lights.push({ p: strike.target, k: 16 });
      glows.push({ p: strike.target, r: 6, k: 1.4 });
    }
  }
  function light(x: number, y: number, z: number) {
    let power = 0;
    for (const l of lights) {
      const dx = x - l.p[0],
        dy = y - l.p[1],
        dz = z - l.p[2];
      power += l.k / (1 + 0.46 * (dx * dx + dy * dy + dz * dz));
    }
    return power;
  }
  const haze = (z: number) =>
    clamp((z - 5) * (s.horizon ? 1 / s.horizon : 0.013), 0, 1);
  const river = s.river;
  // Perspective rays through the ground plane. The same camera-space Z
  // buffer is shared by terrain, triangles, characters and particles.
  for (let y = 0; y < h; y++) {
    const row = add(cam.forward, mul(cam.up, (h * 0.5 - y) / scale));
    let left = 0,
      right = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        t = (x - w * 0.5) / scale,
        dx = row[0] + t * cam.right[0],
        dy = row[1] + t * cam.right[1],
        dz = row[2] + t * cam.right[2];
      const z = s.hill ? groundRay(s.hill, eye, dx, dy, dz) : -eye[1] / dy;
      if (z > 0 && z < (s.horizon ?? 120)) {
        const X = eye[0] + dx * z,
          Z = eye[2] + dz * z;
        const grain = noise(Math.floor(X * 19) + 8191 * Math.floor(Z * 19));
        const patch =
          Math.sin(X * 0.94 + Z * 0.31) * Math.cos(Z * 1.41) +
          0.43 * Math.sin(X * 2.8 - Z * 3 + Math.cos(Z * 6));
        let path = clamp(1.8 - Math.abs(X + Math.sin(Z * 0.28)));
        let soil = ground;
        const Y = s.hill ? eye[1] + dy * z : 0;
        if (s.hill) {
          const h = s.hill;
          path = clamp(9 - Math.abs(X) + patch * 0.65);
          soil =
            Y > h.height - 0.01
              ? 0x716478
              : blend(ground, 0x584960, clamp(Y / h.height));
          if (Math.abs(X) > h.halfWidth && Y > 0) soil = 0x383445;
          if (path > 0) soil = blend(soil, 0x957264, path * 0.72);
          if (
            Y > h.height - 0.01 &&
            Z > h.crest &&
            ((X + 200) % 2 < 0.05 || (Z + 200) % 1.3 < 0.05)
          )
            soil = shade(soil, 0.68);
        }
        if (river) {
          let edge = Infinity;
          for (const [mid, width] of river.crossings)
            edge = Math.min(edge, Math.abs(X - mid) - width / 2);
          path = clamp(1 - edge * 0.8 + 0.6 * patch);
          const bank = Math.abs(Z - river.z) - river.width / 2;
          if (bank < 0.25 * patch && edge > 0) {
            const ripple = Math.sin(Z * 6 + X * 0.75 + patch + f * 0.075);
            pixels[i] = blend(
              bank > -0.55 || edge < 0.4
                ? 0x9bbbb9
                : ripple > 0.86
                  ? 0x668fa0
                  : 0x31566b,
              fog,
              haze(z),
            );
            depth[i] = z;
            continue;
          }
          soil = blend(ground, 0x97785b, path * 0.7);
          if (bank < 1 && edge <= 0)
            soil = Math.floor(Z * 1.7) % 2 === 0 ? 0x77503b : 0x916349;
        }
        const k = 0.68 + 0.06 * patch + 0.29 * grain + path * 0.19;
        if (s.horizon && x % 8 === 0) {
          left = x ? right : light(X, Y, Z);
          right = light(
            X + (cam.right[0] * 8 * z) / scale,
            Y,
            Z + (cam.right[2] * 8 * z) / scale,
          );
        }
        pixels[i] = blend(
          shade(
            soil,
            k,
            s.horizon ? left + ((right - left) * (x % 8)) / 8 : light(X, Y, Z),
          ),
          fog,
          haze(z),
        );
        depth[i] = z;
      } else {
        const norm = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
        const sun = (dx * moon[0] + dy * moon[1] + dz * moon[2]) * norm,
          elevation = dy * norm;
        const clouds =
          Math.sin(dx * 7 + dz * 4 + f * 0.003 + Math.sin(dy * 31)) * 0.085 +
          Math.cos(dy * 54 + dx * 8 + Math.sin(dx * 34)) * 0.052;
        const base = blend(sky, fog, clamp(1 - elevation * 2 + clouds));
        pixels[i] =
          sun > 0.9984
            ? 0xfff3cf
            : blend(base, 0xffdeae, 0.44 * Math.exp(110 * (sun - 1)));
        if (s.hill) {
          const a = dx * norm,
            b = dz * norm,
            ridge =
              0.11 +
              0.046 * Math.sin(15 * a + 8 * b) +
              0.028 * Math.sin(a * 42 - b * 24) +
              0.015 * Math.cos(a * 100 + b * 55);
          if (elevation < ridge)
            pixels[i] = blend(0x36334f, fog, clamp(0.64 - elevation * 2));
          else if (elevation < ridge + 0.012)
            pixels[i] = blend(0x80829b, fog, 0.75);
        }
      }
    }
  }
  function tri(a: V, b: V, c: V, color: number) {
    if (Math.min(a[2], b[2], c[2]) < 0.06) return;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))),
      x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))),
      y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const bx = b[0] - a[0],
      by = b[1] - a[1],
      cx = c[0] - a[0],
      cy = c[1] - a[1],
      det = bx * cy - by * cx;
    if (Math.abs(det) < 1e-6) return;
    const col = blend(color, fog, haze((a[2] + b[2] + c[2]) / 3));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = ((x - a[0]) * cy - (y - a[1]) * cx) / det,
          v = ((y - a[1]) * bx - (x - a[0]) * by) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = 1 / ((1 - u - v) / a[2] + u / b[2] + v / c[2]),
          i = y * w + x;
        if (z < depth[i]) {
          pixels[i] = col;
          depth[i] = z;
        }
      }
  }
  function box(p: V, size: V, color: number, angle = 0, hot = 0) {
    const ca = Math.cos(angle),
      sa = Math.sin(angle),
      v: V[] = [];
    for (let i = 0; i < 8; i++) {
      const x = (i & 1 ? 0.5 : -0.5) * size[0],
        z = (i & 4 ? 0.5 : -0.5) * size[2];
      v.push(
        project([
          p[0] + ca * x + sa * z,
          p[1] + (i & 2 ? 0.5 : -0.5) * size[1],
          p[2] - sa * x + ca * z,
        ]),
      );
    }
    function face(a: number, b: number, c: number, d: number, k: number) {
      const col = shade(color, k, hot);
      tri(v[a], v[b], v[c], col);
      tri(v[a], v[c], v[d], col);
    }
    face(0, 1, 3, 2, 0.92);
    face(4, 5, 7, 6, 0.8);
    face(0, 4, 6, 2, 0.58);
    face(1, 5, 7, 3, 0.7);
    face(2, 3, 7, 6, 1.18);
    face(0, 1, 5, 4, 0.45);
  }
  function rod(a: V, b: V, r: number, color: number, outline = false) {
    const A = project(a),
      B = a === b ? A : project(b);
    if (A[2] < 0.08 || B[2] < 0.08) return;
    const dx = B[0] - A[0],
      dy = B[1] - A[1],
      d2 = dx * dx + dy * dy || 1;
    const R = Math.max(0.6, (r * scale) / Math.min(A[2], B[2]));
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0]) - R)),
      x1 = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0]) + R));
    const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1]) - R)),
      y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1]) + R));
    const mist = haze(A[2]),
      col = blend(color, fog, mist),
      edge = blend(ink, fog, mist),
      dark = blend(shade(color, 0.68), fog, mist),
      lit = blend(shade(color, 1.14), fog, mist);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const t = clamp(((x - A[0]) * dx + (y - A[1]) * dy) / d2);
        const z = 1 / ((1 - t) / A[2] + t / B[2]),
          rad = Math.max(0.6, (r * scale) / z);
        const u = (x - A[0] - t * dx) / rad,
          v = (y - A[1] - t * dy) / rad,
          q = 1 - u * u - v * v;
        if (q < 0) continue;
        const i = y * w + x,
          d = z - r * Math.sqrt(q);
        if (d >= depth[i]) continue;
        depth[i] = d;
        pixels[i] =
          outline && q < Math.min(0.32, 4 / rad)
            ? edge
            : v + u * 0.38 > 0.52
              ? dark
              : v + u * 0.38 < -0.58
                ? lit
                : col;
      }
  }
  const ball = (p: V, r: number, c: number, line = false) =>
    rod(p, p, r, c, line);
  const brush = {
    box,
    ball,
    rod,
    shade,
    face: (a: V, b: V, c: V, color: number) =>
      tri(project(a), project(b), project(c), color),
  };
  for (const d of flyers) {
    const p = flightPoint(d, f);
    if (project(p)[2] > -15 * d.scale) wyrm(d, f, brush);
  }
  for (const [index, o] of s.props.entries()) {
    const [x, y, z] = o.at,
      [a, b, c] = o.size,
      col = rgb(o.color);
    if (s.horizon) {
      const [u, v, d] = project([x, y + b / 2, z]),
        r = Math.max(a, b, c) * 1.6;
      if (
        d + r < 0 ||
        d - r > s.horizon ||
        Math.abs(u - w / 2) * d > (w / 2) * d + r * scale * 3 ||
        Math.abs(v - h / 2) * d > (h / 2) * d + r * scale * 3
      )
        continue;
    }
    if (o.kind === "Wall" || o.kind === "Tower" || o.kind === "House") {
      fortress(
        o,
        f,
        state.broken[index],
        (state.damage[index] ?? 0) / (o.strength ?? 1),
        Math.min(1.45, light(x, y + b * 0.5, z)),
        brush,
      );
    } else if (o.kind === "Pine") {
      rod(o.at, [x, y + b, z], 0.12, 0x302932);
      for (let j = 0; j < 3; j++) {
        const top = project([x, y + b * (0.68 + 0.16 * j), z]);
        const ring = Array.from({ length: 7 }, (_, i) =>
          project([
            x + Math.cos((i * Math.PI) / 3) * a * (0.6 - j * 0.12),
            y + b * (0.24 + 0.19 * j),
            z + Math.sin((i * Math.PI) / 3) * c * (0.6 - j * 0.12),
          ]),
        );
        for (let i = 0; i < 6; i++)
          tri(top, ring[i], ring[i + 1], shade(col, 0.75 + 0.12 * i));
      }
    } else if (o.kind === "Tent") {
      const top = project([x, y + b, z]);
      const v = Array.from({ length: 5 }, (_, i) =>
        project([
          x + (i % 4 < 2 ? -1 : 1) * a * 0.5,
          y,
          z + (i % 4 === 0 || i % 4 === 3 ? -1 : 1) * c * 0.5,
        ]),
      );
      for (let i = 0; i < 4; i++)
        tri(top, v[i], v[i + 1], shade(col, 0.7 + 0.15 * i));
    } else if (o.kind === "Beacon") {
      rod(o.at, [x, y + b, z], a / 2, 0x3d2322);
      for (let j = 0; j < 6; j++)
        ball(
          [x + 0.065 * Math.sin(f * 0.6 + j), y + b + j * 0.063, z],
          0.17 - j * 0.02,
          j < 3 ? 0xffe699 : 0xff8129,
        );
    } else if (o.kind === "Gate") {
      for (const side of [-1, 1])
        box([x + side * a * 0.4, y + b * 0.45, z], [a * 0.12, b * 0.9, c], col);
      box([x, y + b * 0.85, z], [a, b * 0.2, c * 1.4], col);
      box([x, y + b, z], [a * 1.2, b * 0.11, c * 2], ink);
    } else box([x, y + b / 2, z], o.size, col);
  }
  const flags = new Map<number, V[]>();
  const speaker = s.titles?.find((t) => f >= t.from && f < t.to)?.speaker;
  for (const b of state.bodies) {
    const spec = s.bodies![b.id];
    ball(b.p, spec.radius, shade(rgb(spec.color), 1, light(...b.p)), true);
  }
  for (const a of state.people) {
    const { p, id } = a,
      g = s.groups[a.group],
      center = project(add(p, [0, 1, 0])),
      z = center[2];
    if (
      z < 0.25 ||
      z > (s.horizon ?? Infinity) ||
      Math.abs(center[0] - w / 2) > w / 2 + (scale * 2) / z ||
      Math.abs(center[1] - h / 2) > h / 2 + (scale * 3) / z
    )
      continue;
    const variant = noise(id + 71),
      mood = noise(id + 16);
    const leader = g.role === "Commander",
      talking = !!speaker && speaker === g.name;
    const signal =
      g.signals?.reduce(
        (best, t) =>
          Math.max(best, clamp((f - t) / 14) * clamp((t + 96 - f) / 24)),
        0,
      ) ?? 0;
    const angle =
        (talking
          ? (g.heading * Math.PI) / 180 +
            (g.addressUntil !== undefined && f < g.addressUntil ? Math.PI : 0)
          : a.yaw) +
        Math.sin(id + f * (talking ? 0.041 : 0.093)) * (talking ? 0.31 : 0.09),
      sa = Math.sin(angle),
      ca = Math.cos(angle);
    const route = drive(g, f),
      down = clamp((f - (g.fallAt ?? Infinity) - (id % 34)) / 18);
    const pace =
      route && f - a.fight > 16 && f - a.hit > 30 && !down
        ? Math.min(1, len(route) * 0.5)
        : 0;
    const cycle = ((f + id * 7) * Math.PI) / 10,
      walk = Math.sin(cycle) * pace;
    const fall = Math.max(
        down,
        clamp((f - a.hit) / 6) * clamp((31 - f + a.hit) / 13),
      ),
      lean =
        fall * 1.38 - (g.undead && !down ? 0.13 + 0.065 * Math.sin(cycle) : 0),
      bob =
        0.057 * Math.abs(walk) +
        fall * 0.24 +
        (talking ? 0.022 * Math.sin(f * 0.33) : 0);
    const hand = clamp(1 - (f - a.fight) / 15),
      hot = Math.min(1.9, light(p[0], p[1] + 1, p[2]));
    const col = shade(rgb(g.color), 0.85 + noise(id) * 0.26, hot * 0.58);
    function at(x: number, y: number, z: number): V {
      y *= 0.94 + variant * 0.1;
      x += hand * 0.085 * y;
      const d = z * Math.cos(lean) - y * Math.sin(lean);
      return [
        p[0] + x * ca + d * sa,
        p[1] + y * Math.cos(lean) + z * Math.sin(lean) + bob,
        p[2] - x * sa + d * ca,
      ];
    }
    const feet = project([
        p[0] + 0.17,
        elevation(s, p[0], p[2]) + 0.01,
        p[2] - 0.18,
      ]),
      r = (scale * 0.56) / z,
      ry = Math.max(1, r * clamp((eye[1] - p[1]) / z, 0.16, 1));
    for (
      let y = Math.max(0, Math.floor(feet[1] - ry));
      y < Math.min(h, feet[1] + ry);
      y++
    )
      for (
        let x = Math.max(0, Math.floor(feet[0] - r));
        x < Math.min(w, feet[0] + r);
        x++
      ) {
        const i = y * w + x;
        if (
          Math.abs(depth[i] - feet[2]) < 0.55 &&
          ((x - feet[0]) / r) ** 2 + ((y - feet[1]) / ry) ** 2 < 1
        )
          pixels[i] = shade(pixels[i], 0.54);
      }
    const detail = z < 22;
    const gesture = leader
      ? Math.max(signal, talking ? 0.48 + 0.34 * Math.sin(f * 0.105) : 0)
      : 0;
    for (const side of [-1, 1]) {
      const foot = at(
        side * 0.16,
        0.045 + Math.max(0, side * Math.cos(cycle)) * 0.16 * pace,
        side * walk * 0.35,
      );
      const knee = at(side * 0.14, 0.38, side * walk * 0.18 + 0.12);
      rod(at(side * 0.12, 0.75, 0), knee, 0.058, ink);
      rod(knee, foot, 0.05, ink);
      if (detail) rod(foot, add(foot, [sa * 0.14, 0, ca * 0.14]), 0.068, ink);
      const wrist = at(
        side * 0.38,
        1.03 +
          hand * 0.26 +
          (side === 1 ? gesture * 0.98 : 0) +
          (g.undead ? 0.31 + 0.14 * Math.sin(id + cycle) : 0),
        side * -0.11 * walk + (g.undead ? 0.67 : 0.29) + hand * 0.22,
      );
      rod(at(side * 0.24, 1.34, 0), at(side * 0.42, 1.05, 0), 0.056, ink);
      rod(at(side * 0.42, 1.05, 0), wrist, 0.052, ink);
      ball(wrist, 0.083, g.undead ? 0x96bfae : 0xffca91, true);
      if (g.undead && !leader) {
        if (detail)
          for (let j = -1; j < 2; j++)
            rod(
              wrist,
              add(wrist, [0.13 * sa + j * 0.046, 0.07, 0.13 * ca]),
              0.022,
              0xcde4c4,
            );
        continue;
      }
      if (side === 1 && leader) {
        rod(wrist, at(0.5, 1.26 + gesture * 1.08, 0.37), 0.044, gold, true);
        rod(
          at(0.5, 1.26 + gesture * 1.08, 0.37),
          at(0.65, 1.94 + gesture * 1.05, 0.5),
          0.055,
          0xe1eef6,
          true,
        );
      } else if (side === 1) {
        const lower = clamp(
          (f - (s.ceasefire ?? Infinity) - 30 - (id % 30)) / 30,
        );
        const tip = at(
          0.42,
          2.39 - hand * 1.11 + noise(id) * 0.26 - lower * 1.55,
          0.5 + hand * 0.72 + lower * 1.08,
        );
        rod(wrist, tip, 0.025, 0x9d7351);
        rod(tip, add(tip, mul(unit(sub(tip, wrist)), 0.23)), 0.043, 0xcfe1ea);
      } else if (detail) {
        ball(
          add(wrist, [sa * 0.08, 0, ca * 0.08]),
          0.225,
          shade(col, 0.72),
          true,
        );
        ball(add(wrist, [sa * 0.275, 0, ca * 0.275]), 0.081, gold, true);
      }
    }
    rod(
      at(0, 0.86, 0),
      at(0, 1.27, 0),
      detail && fall < 0.3 ? 0.225 : 0.293,
      col,
      true,
    );
    if (detail && fall < 0.3) {
      for (let j = 0; j < 5; j++)
        box(
          at(0, 0.78 + j * 0.131, 0),
          [0.57 - j * 0.015, 0.105, 0.48],
          j === 1 ? ink : col,
          angle,
          hot * 0.2,
        );
      for (const side of [-1, 1])
        for (let j = 0; j < 4; j++)
          ball(at(side * 0.17, 0.94 + j * 0.128, 0.259), 0.021, gold);
    }
    ball(
      at(0, 1.715, 0),
      0.381,
      shade(g.undead ? 0x9dbfb3 : 0xffdfb2, 0.79 + mood * 0.23, hot * 0.3),
      true,
    );
    if (g.undead) {
      ball(at(0, 1.8, -0.12), 0.346, 0x34434d, true);
      if (leader)
        for (let i = -2; i <= 2; i++)
          rod(
            at(i * 0.13, 1.91, 0.18),
            at(i * 0.17, 2.43 - Math.abs(i) * 0.09, 0.16),
            0.057,
            0x99edff,
            true,
          );
      if (z < 55)
        for (const side of [-1, 1]) {
          ball(at(side * 0.145, 1.73, 0.322), 0.104, ink);
          ball(at(side * 0.145, 1.73, 0.405), 0.046, down ? ink : 0x6cffff);
          rod(
            at(side * 0.05, 1.78, 0.369),
            at(side * 0.23, 1.86, 0.27),
            0.032,
            ink,
          );
        }
      if (detail) {
        rod(at(-0.125, 1.54, 0.308), at(0.125, 1.55, 0.308), 0.052, ink);
        for (let i = -2; i <= 2; i++)
          rod(
            at(i * 0.044, 1.52, 0.356),
            at(i * 0.044, 1.56, 0.356),
            0.013,
            0xe2d6a7,
          );
      }
    } else
      ball(
        at(0, 1.92, -0.045),
        0.36,
        variant > 0.76 ? 0x53445c : 0x27344b,
        true,
      );
    if (detail && !g.undead) {
      for (let j = 0; j < 10; j++) {
        const point = (i: number) =>
          at(
            0.424 * Math.cos(i * 0.62832),
            1.89,
            0.424 * Math.sin(i * 0.62832),
          );
        rod(point(j), point(j + 1), 0.037, ink);
      }
      for (const side of [-1, 1]) {
        const blink = (f + id * 3 + 22) % 81 < 3;
        rod(
          at(side * 0.127, 1.738, 0.353),
          at(side * 0.127, blink ? 1.74 : 1.674, 0.353),
          0.032,
          ink,
        );
        rod(
          at(side * 0.055, 1.79, 0.372),
          at(side * 0.203, 1.765 + 0.079 * mood, 0.31),
          0.023,
          ink,
        );
        rod(
          at(side * 0.34, 1.856, 0),
          at(side * 0.39, 1.56, -0.05),
          0.084,
          col,
          true,
        );
      }
      rod(
        at(-0.06, 1.563, 0.345),
        at(0.068, 1.566, 0.345),
        talking
          ? 0.018 + 0.057 * Math.abs(Math.sin(f * 0.46))
          : hand > 0.25 || (!leader && Math.sin(f * 0.22 + id) > 0.76)
            ? 0.048
            : 0.017,
        ink,
      );
      if (leader ? g.heading === 0 : variant < 0.29)
        for (const side of [-1, 1])
          rod(at(0, 1.63, 0.37), at(side * 0.135, 1.593, 0.327), 0.031, ink);
      rod(at(0, 1.92, 0.33), at(0, 2.09, 0.29), 0.045, gold);
    }
    if (leader && !g.undead) {
      for (const side of [-1, 1]) {
        rod(
          at(side * 0.28, 1.38, 0),
          at(side * 0.38, 1.32, 0),
          0.102,
          gold,
          true,
        );
        rod(at(0, 1.93, 0.36), at(side * 0.27, 2.13, 0.26), 0.038, gold);
      }
      for (let j = 0; j < 6; j++)
        ball(
          at(
            0,
            2.26 + 0.23 * Math.sin(j * 0.55),
            -0.09 * j + 0.03 * Math.sin(f * 0.14 + j),
          ),
          0.113,
          j < 2 ? gold : g.heading === 0 ? 0xfdf0c6 : 0xff6035,
          true,
        );
      rod(at(-0.24, 1.38, 0.235), at(0.2, 0.82, 0.265), 0.047, gold);
    }
    if (!g.undead)
      rod(
        at(0, 2.19, 0),
        at(0, 2.27 + 0.23 * variant, -0.15),
        0.074,
        a.flag ? gold : col,
        true,
      );
    if (a.flag && !down) {
      const pole = at(
        -0.31 - signal * 0.85,
        3.27 + signal * 0.66 + (g.role === "Signal" && s.hill?.height ? 1 : 0),
        -0.23,
      );
      rod(at(-0.31, 0.5, -0.23), pole, 0.035, 0x694731);
      const phase = id % 7;
      if (!flags.has(phase)) flags.set(phase, banner(f, s.wind, phase));
      const grid = flags
        .get(phase)!
        .map((v) => project(add(pole, mul(v, g.role === "Signal" ? 1.85 : 1))));
      for (let i = 7; i < 24; i++)
        if (i % 6) {
          const color =
            g.role === "Signal" && f >= (s.ceasefire ?? Infinity)
              ? 0xfff8dc
              : i % 6 === 1 || i % 6 === 5
                ? gold
                : shade(col, 1.05 + 0.21 * Math.sin(i + f * 0.24));
          tri(grid[i - 7], grid[i - 6], grid[i], color);
          tri(grid[i - 7], grid[i], grid[i - 1], color);
        }
    }
  }
  for (const a of state.shots) {
    const o = s.shots[a.id];
    rod(a.p, add(a.p, mul(a.v, -0.07)), o.radius * 0.42, rgb(o.color));
    ball(a.p, o.radius, 0xffefa8);
  }
  for (const e of effects) {
    const t = (f - e.frame) / 30,
      fire = e.kind === "burst";
    if (fire)
      for (let j = 0; j < 32; j++) {
        const a = noise(j + e.id) * 6.28,
          r = noise(21 + j) * Math.min(2.2, t * 6);
        const p = add(e.p, [
          Math.cos(a) * r,
          0.26 + noise(j * 17) * t * 3 + t * 1.2,
          Math.sin(a) * r,
        ]);
        const color =
          t < 0.19 + noise(j) * 0.32
            ? j % 3
              ? 0xff982f
              : 0xffed98
            : blend(0x33283b, fog, t * 0.35);
        ball(
          p,
          (0.22 + noise(j + 3) * 0.61) *
            Math.min(1, 0.2 + t * 6) *
            clamp(1.64 - t),
          color,
        );
      }
    for (let j = 0; j < (fire ? 58 : 7); j++) {
      const speed = fire ? 10 : 3;
      const d: V = [
        (noise(j + 4) - 0.5) * speed,
        noise(j) * speed,
        (noise(j + 85) - 0.5) * speed,
      ];
      const p = add(add(e.p, mul(d, t)), [0, -5 * t * t, 0]);
      if (p[1] > 0) rod(p, add(p, mul(d, -0.024)), 0.019, 0xffd371);
    }
  }
  for (const g of glows) {
    const [x, y, z] = project(g.p);
    if (z < 0.25) continue;
    const r = (scale * g.r) / z;
    for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(h, y + r); j++)
      for (
        let i = Math.max(0, Math.floor(x - r));
        i < Math.min(w, x + r);
        i++
      ) {
        const index = j * w + i;
        if (depth[index] < z - g.r * 0.6) continue;
        const m = ((i - x) ** 2 + (j - y) ** 2) / (r * r);
        if (m < 1) pixels[index] = shade(pixels[index], 1, g.k * (1 - m) ** 3);
      }
  }
  for (let i = 0; i < 170; i++) {
    const p: V = [
      noise(i) * 42 - 21 + Math.sin(i + f * 0.023) * s.wind[0],
      (noise(i + 342) * 9 + f * 0.015) % 9,
      noise(i + 610) * 46 - 23,
    ];
    const pt = project(p);
    if (pt[2] > 0.8 && pt[2] < 26)
      rod(p, add(p, [0.008, 0.041, 0.006]), 0.009, 0xffc471);
  }
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < pixels.length; i++) {
    const c = pixels[i],
      j = i * 4;
    rgba[j] = c >> 16;
    rgba[j + 1] = c >> 8;
    rgba[j + 2] = c;
    rgba[j + 3] = 255;
  }
  return { rgba, depth };
}
