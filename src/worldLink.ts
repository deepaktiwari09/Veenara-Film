import { z } from "zod";
const key = z.string().min(1).max(64);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const reportSchema = z
  .object({
    id: z.uuid(),
    day: z.int32(),
    title: z.string().trim().min(1).max(200),
    kind: z.enum(["Built", "Damaged", "Repaired", "Retired", "Use", "Ferry"]),
    ferry: z
      .object({
        vessel: z.string().trim().min(1).max(60),
        crew: z.string().trim().min(1).max(60),
        setup: z.int().min(2).max(365000),
        capacity: z.int().min(1).max(1000000),
      })
      .optional(),
  })
  .refine(
    (r) =>
      r.kind === "Ferry"
        ? !!r.ferry &&
          r.ferry.crew.toLowerCase() !== r.ferry.vessel.toLowerCase() &&
          r.day + r.ferry.setup <= 2147483647
        : !r.ferry,
    "Assign separate vessel and crew and allow at least two setup days.",
  );
export const visitSchema = z.object({
  changes: z.array(reportSchema).max(100).optional(),
  version: z.literal(1),
  id: key,
  hash,
  revision: key,
  name: z.string(),
  location: key,
  place: z.string(),
  continuity: z.enum(["History", "Simulation"]),
  day: z.int32(),
  tick: z.int().min(0).max(6000),
  at: z.int().min(0).max(17999),
  request: z.string(),
  label: z.string().trim().min(1).max(100),
  audio: z.array(
    z.object({
      project: z.uuid(),
      asset: z.uuid(),
      sha256: hash,
      arrival: z.int().nonnegative(),
      source: key,
    }),
  ),
});
export type Visit = z.infer<typeof visitSchema>;
const place = z.object({
  id: key,
  name: z.string(),
  kind: z.string(),
  parent: z.string(),
  x: z.number(),
  y: z.number(),
  angle: z.number(),
  points: z.array(z.tuple([z.number(), z.number()])),
  binding: z.object({ pin: hash }).optional(),
});
const fact = z.object({
  id: key,
  kind: z.string(),
  day: z.int32(),
  subject: z.string(),
  title: z.string(),
  certainty: z.string(),
  source: z.string(),
});
const text = z.string();
export const worldSchema = z.object({
  id: key,
  revision: key,
  details: z.looseObject({
    name: text,
    atlas: z.object({ places: z.array(place).max(5000) }).optional(),
    history: z
      .object({
        calendar: text,
        epoch: z.int(),
        days: z.int().positive(),
        facts: z.array(fact),
      })
      .optional(),
    simulation: z
      .object({
        crossing: key,
        day: z.int32(),
        collapse: z.int().nullable(),
        other: text,
        traffic: z.array(
          z.object({ name: text, arrival: z.int(), independent: z.boolean() }),
        ),
      })
      .optional(),
    society: z
      .object({
        members: z.array(z.object({ id: key, name: text })),
        entries: z.array(
          z.object({
            owner: key,
            kind: text,
            place: text,
            day: z.int(),
            until: z.int().nullable(),
          }),
        ),
      })
      .optional(),
    laws: z
      .object({
        conditions: z.array(
          z.object({ node: text, key: text, value: text, unit: text }),
        ),
        links: z.array(
          z.object({
            from: text,
            to: text,
            kind: text,
            action: text.nullish(),
          }),
        ),
      })
      .optional(),
    acoustics: z
      .object({
        listener: key,
        profiles: z.array(
          z.object({
            place: key,
            source: text,
            boundary: text,
            surface: text,
            start: z.int(),
          }),
        ),
      })
      .optional(),
    styles: z.array(z.object({ id: key, z: z.number() })).optional(),
  }),
});
export type World = z.infer<typeof worldSchema>;
export const takeSchema = z.object({
  id: z.uuid(),
  clips: z
    .array(
      z.object({
        asset: z.uuid(),
        start: z.int().nonnegative(),
        worldSource: z.object({
          sha256: hash,
          pad: z.int().min(0).max(47),
          profile: z.object({ place: key, source: text }),
          path: z.object({ arrival: z.int().min(0).max(384000) }),
        }),
      }),
    )
    .min(1)
    .max(8),
});
export type Take = z.infer<typeof takeSchema>;
export function resolve(
  w: World,
  day: number,
  tick: number,
  simulation: boolean,
) {
  const d = w.details,
    places = d.atlas?.places ?? [],
    index = new Map(places.map((p) => [p.id, p]));
  const facts = [...(d.history?.facts ?? [])].sort((a, b) => a.day - b.day);
  const states = new Map<string, (typeof facts)[number]>(),
    built = new Set<string>();
  for (const f of facts) {
    if (f.kind === "Built") built.add(f.subject);
    if (
      f.day <= day &&
      ["Built", "Damaged", "Repaired", "Retired"].includes(f.kind)
    )
      states.set(f.subject, f);
  }
  const z = new Map(d.styles?.map((s) => [s.id, s.z]));
  const plan =
    simulation && d.simulation?.day === day ? d.simulation : undefined;
  const rules = new Map(
    d.laws?.conditions.map((c) => [`${c.node}/${c.key}`, c.value]),
  );
  const links = new Map(d.laws?.links.map((l) => [`${l.to}/${l.kind}`, l]));
  const area = places.map((p) => {
    let x = 0,
      y = 0,
      elevation = 0,
      angle = 0,
      at = p.id;
    const chain: string[] = [];
    while (at) {
      const node = index.get(at);
      if (!node || chain.length >= 65) throw Error("Broken atlas hierarchy");
      const a = (node.angle * Math.PI) / 180;
      [x, y] = [
        node.x + x * Math.cos(a) - y * Math.sin(a),
        node.y + x * Math.sin(a) + y * Math.cos(a),
      ];
      elevation += z.get(at) ?? 0;
      angle += node.angle;
      chain.push(at);
      at = node.parent;
    }
    function condition(k: "Access" | "Support") {
      let node = "place:" + p.id;
      const seen = new Set<string>();
      while (!seen.has(node)) {
        const value = rules.get(`${node}/${k}`);
        if (value)
          return k === "Access"
            ? (links.get(`${node}/Operates`)?.action ?? value)
            : value;
        const link = links.get(
          `${node}/${k === "Access" ? "Controls access" : "Supports"}`,
        );
        if (!link) return seen.size ? "Unknown" : undefined;
        seen.add(node);
        node = link.from;
      }
      return "Unknown";
    }
    let status = "Undated",
      reason = "";
    for (const id of chain) {
      const f = states.get(id);
      if (f?.kind === "Damaged" || f?.kind === "Retired") {
        status = f.kind;
        reason = f.title;
        break;
      }
      if (!f && built.has(id)) {
        status = "Not built";
        break;
      }
      if (id === p.id && f) {
        status = "Available";
        reason = f.title;
      }
    }
    if (["Available", "Undated"].includes(status)) {
      if (condition("Access") === "Closed" || condition("Support") === "Off")
        status = "Blocked";
      else if (
        condition("Access") === "Unknown" ||
        condition("Support") === "Unknown"
      )
        status = "Unverified";
      else if (
        plan &&
        chain.includes(plan.crossing) &&
        plan.collapse !== null &&
        tick >= plan.collapse
      ) {
        status = "Collapsed";
        reason = `Simulation at ${plan.collapse / 10} s`;
      }
    }
    return { ...p, x, y, elevation, angle, status, reason };
  });
  return { area, facts, plan };
}
export function review(
  w: World,
  area: ReturnType<typeof resolve>["area"],
  location: string,
  script: string,
) {
  const missing: string[] = [],
    issues: string[] = [],
    matches = new Set<string>();
  const people = w.details.society?.members ?? [];
  const normalized = (s: string) => s.trim().toLowerCase();
  for (const m of script.matchAll(/\[\[([^\]\n]+)\]\]/g)) {
    const term = normalized(m[1]);
    const found = [...area, ...people].filter(
      (p) => normalized(p.name) === term || p.id === term,
    );
    if (found.length !== 1)
      missing.push(`${found.length ? "Ambiguous" : "Missing"}: ${m[1]}`);
    else matches.add(found[0].id);
  }
  const crossing =
    /\b(cross(?:es|ing|ed)?|traverse[sd]?|drive[sn]?|train|railway|bridge)\b/i.test(
      script,
    );
  const lower = normalized(script);
  for (const p of area) {
    if (
      !matches.has(p.id) &&
      !lower.includes(normalized(p.name)) &&
      !(p.id === location && crossing)
    )
      continue;
    if (!["Available", "Undated"].includes(p.status))
      issues.push(
        `${p.name}: ${p.status} · ${p.reason}. ${crossing ? "Crossing conflicts with this state. Hold the train before the span, choose a verified open date or stage a diversion." : "Verify the proposed action."}`,
      );
    else if (p.status === "Undated")
      issues.push(`${p.name}: no dated availability. Verify before use.`);
  }
  return [...missing, ...issues];
}
// The source WAV already contains the residual within Sound's millisecond.
// Film places whole frames, so add only the remaining millisecond offset.
export function alignStem(
  buffer: ArrayBuffer,
  start: number,
  pad: number,
  arrival: number,
) {
  const bytes = new Uint8Array(buffer),
    v = new DataView(buffer);
  const samples = start * 48;
  if (
    bytes.length < 44 ||
    v.getUint32(0) !== 0x52494646 ||
    v.getUint32(8) !== 0x57415645 ||
    v.getUint32(36) !== 0x64617461 ||
    v.getUint16(20, true) !== 1 ||
    v.getUint16(22, true) !== 2 ||
    v.getUint32(24, true) !== 48000 ||
    v.getUint16(34, true) !== 16 ||
    v.getUint32(40, true) !== bytes.length - 44 ||
    samples + pad !== arrival ||
    arrival > 384000 ||
    bytes.length !== 44 + 4 * (192000 + (pad ? 48 : 0))
  )
    throw Error("Invalid Worlds take or sample clock");
  const offset = samples % 1600;
  const out = new Uint8Array(44 + 4 * (offset + pad + 192000));
  out.set(bytes.subarray(0, 44));
  out.set(bytes.subarray(44, 44 + 4 * (pad + 192000)), 44 + offset * 4);
  const header = new DataView(out.buffer);
  header.setUint32(4, out.length - 8, true);
  header.setUint32(40, out.length - 44, true);
  return { frame: Math.floor(samples / 1600), bytes: out };
}
