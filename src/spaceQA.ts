import {
  lens,
  simulate3,
  len,
  sub,
  add,
  type Space,
  type V,
} from "./engine/space";
import { sizes, type Timeline } from "./model";
import { sourceAt } from "./engine/remap";
import type { Report } from "./quality";
import { raster3 } from "./engine/raster3";
export function blockedImpact(space: Space, f: number, at: V, aspect: number) {
  const h = 180,
    w = Math.round(h * aspect);
  const [x, y, z] = lens(space, f, w, h).project(at);
  if (z <= 0 || x < 0 || y < 0 || x >= w || y >= h) return true;
  const { depth } = raster3(space, f, w, h);
  // Sample an area, so a single spear pixel does not veto an action beat.
  let clear = 0;
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const u = Math.floor(x) + i,
        v = Math.floor(y) + j;
      if (u >= 0 && v >= 0 && u < w && v < h && depth[v * w + u] >= z - 0.65)
        clear++;
    }
  return clear < 5;
}
export function spatialAudit(
  space: Space,
  frames: number[],
  w: number,
  h: number,
) {
  let overlaps = 0,
    peak = 0,
    nearest = Infinity,
    closest = 0,
    clashes = 0,
    air = 0;
  const impacts: { f: number; at: V; visible: boolean }[] = [];
  for (const f of frames) {
    const cam = lens(space, f, w, h),
      state = simulate3(space, f);
    let n = 0;
    const sorted = state.people
      .filter(
        (a) => f < (space.groups[a.group].fallAt ?? Infinity) + (a.id % 34),
      )
      .sort((a, b) => a.p[0] - b.p[0]);
    for (const [j, a] of sorted.entries()) {
      const d = len(sub(cam.eye, add(a.p, [0, 1.7, 0])));
      if (d < nearest) {
        nearest = d;
        closest = f;
      }
      air = Math.max(air, a.p[1]);
      for (let k = j - 1; k >= 0 && a.p[0] - sorted[k].p[0] < 0.65; k--)
        if (len(sub(a.p, sorted[k].p)) < 0.65) n++;
    }
    peak = Math.max(peak, n);
    overlaps += n;
    for (const e of state.events)
      if (e.frame === f) {
        if (e.kind === "clash") clashes++;
        if (e.kind === "burst") {
          const [x, y, z] = cam.project(e.p);
          impacts.push({
            f,
            at: e.p,
            visible:
              z > 0.1 &&
              x > w * 0.06 &&
              x < w * 0.94 &&
              y > h * 0.06 &&
              y < h * 0.94,
          });
        }
      }
  }
  return { overlaps, peak, nearest, closest, clashes, air, impacts };
}
export function reframe(space: Space, frames: number, w: number, h: number) {
  const indices = Array.from({ length: frames }, (_, i) => i);
  const baseline = spatialAudit(space, indices, w, h);
  const candidate = structuredClone(space);
  let after = baseline;
  for (
    let retry = 0;
    retry < 4 && after.impacts.some((e) => !e.visible);
    retry++
  ) {
    for (const e of after.impacts) {
      if (e.visible || candidate.camera.length >= 256) continue;
      const c = lens(space, e.f, w, h);
      if (e.at.some((v) => Math.abs(v) > 1000)) continue;
      const mark = {
        frame: e.f,
        eye: c.eye,
        look: e.at,
        fov: Math.min(
          110,
          Math.max(58, (Math.atan((h * 0.5) / c.scale) * 360) / Math.PI),
        ),
      };
      const existing = candidate.camera.find((k) => k.frame === e.f);
      if (existing) Object.assign(existing, mark);
      else candidate.camera.push(mark);
    }
    candidate.camera.sort((a, b) => a.frame - b.frame);
    after = spatialAudit(candidate, indices, w, h);
  }
  const missed = (a: typeof after) =>
    a.impacts.filter((e) => !e.visible).length;
  const better =
    missed(after) < missed(baseline) &&
    after.nearest >= Math.min(1.5, baseline.nearest) &&
    after.impacts.every((e, i) => e.visible || !baseline.impacts[i].visible);
  return {
    space: better ? candidate : space,
    message: `${baseline.clashes} contact events · ${baseline.overlaps} close pairs · ${missed(baseline)}/${baseline.impacts.length} impacts outside safe frame. ${better ? `Draft camera revision: ${missed(after)} missed. Review before applying.` : "No safer impact revision found."}`,
  };
}
export function spaceQA(t: Timeline): Report {
  const report: Report = { stage: "XYZ direction", summary: "", findings: [] };
  let offset = 0;
  for (const c of t.clips) {
    if (c.scene.space && !c.media) {
      const frames = Array.from({ length: c.end - c.start }, (_, i) =>
        sourceAt(c, c.start + i),
      );
      const [w, h] = sizes[t.ratio],
        a = spatialAudit(c.scene.space, frames, w, h);
      report.summary += `${c.scene.title}: ${a.clashes} contacts, ${a.impacts.length} impacts, ${a.overlaps} close pairs. `;
      for (const e of a.impacts)
        if (!e.visible)
          report.findings.push({
            frame: offset + frames.indexOf(e.f),
            severity: "Review",
            code: "xyz-impact",
            message:
              "Impact center outside safe frame. Check intent or run World Builder camera review.",
          });
        else if (blockedImpact(c.scene.space, e.f, e.at, w / h))
          report.findings.push({
            frame: offset + frames.indexOf(e.f),
            severity: "Review",
            code: "xyz-blocked",
            message:
              "Foreground geometry covers the impact center. Review this angle.",
          });
      if (a.nearest < 1.5)
        report.findings.push({
          frame: offset + frames.indexOf(a.closest),
          severity: "Review",
          code: "xyz-clearance",
          message: `Camera passes ${a.nearest.toFixed(2)} m from a head. Check foreground blockage.`,
        });
    }
    offset += c.end - c.start;
  }
  return report;
}
