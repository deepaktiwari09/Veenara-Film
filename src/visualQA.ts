import { render } from "./render";
import { finding, type Report, type Finding } from "./quality";
import { type Timeline, total } from "./model";
import { bounds } from "./engine/stage";
import { sourceAt } from "./engine/remap";
import { evaluate } from "./engine/curves";
import { measure, flash, contribution } from "./pixelQA";
import { canvasPainter } from "./canvas";
import { paint } from "./engine/animation";
import { evaluateFrame } from "./engine/frame";
import { rotatePoint } from "./engine/camera";
import { relayPlan } from "./engine/ensemble";
import { usesBothHands } from "./engine/interaction";
import { signature } from "./regression";
export async function visualQA(
  t: Timeline,
  progress: (s: string) => void,
  signal: AbortSignal,
  pixels?: string[],
): Promise<Report> {
  const findings: Finding[] = [],
    seen = new Set<string>();
  let previous = -1,
    a = NaN,
    b = NaN,
    n = 0,
    lum = 0;
  const offsets: number[] = [];
  const probe = document.createElement("canvas");
  let checks = 0,
    still = 0,
    last: Uint8ClampedArray | undefined;
  let start = 0;
  for (const c of t.clips) {
    offsets.push(start);
    start += c.end - c.start;
  }
  try {
    await render(t, progress, signal, "Canvas", false, (canvas, f, index) => {
      if (index !== previous) {
        seen.clear();
        a = NaN;
        b = NaN;
        previous = index;
        last = undefined;
        still = 0;
      }
      const w = canvas.width,
        h = canvas.height,
        data = canvas.getContext("2d")!.getImageData(0, 0, w, h).data,
        p = measure(data);
      pixels?.push(signature(data, w, h));
      function flag(code: string, msg: string, frame = f) {
        if (!seen.has(code)) findings.push(finding(frame, msg, code));
        seen.add(code);
      }
      if (p.transparent > 0.01)
        flag(
          "alpha-hole",
          "Incomplete frame coverage: transparent output pixels",
        );
      if (p.contrast < 1.5)
        flag(
          "flat-frame",
          "Nearly uniform frame. Verify fades and missing picture.",
        );
      if (p.luma < 20 || p.luma > 236)
        flag("exposure", `Extreme mean luma ${p.luma.toFixed(1)} / 255`);
      if (p.black > 0.35 || p.white > 0.35)
        flag(
          "tonal-clip",
          `${Math.round(Math.max(p.black, p.white) * 100)}% near ${p.black > p.white ? "black" : "white"}`,
        );
      if (flash(a, b, p.luma))
        flag("flash", "Isolated one-frame brightness reversal", f - 1);
      a = b;
      b = p.luma;
      lum += b;
      n++;
      const c = t.clips[index];
      if (last && data.every((v, i) => v === last![i])) still++;
      else still = 0;
      last = data;
      if (still === 14)
        flag(
          "frozen-picture",
          "15 identical composited frames. Confirm this hold is intentional.",
          f - 14,
        );
      if (c.media || c.scene.space) return;
      const local = sourceAt(c, c.start + f - offsets[index]),
        k = evaluate(c.keys, local),
        angle = (k.rotation * Math.PI) / 180;
      const s = c.scene,
        contact = (s.cue ?? 0) + (s.duration ?? 24);
      const route = relayPlan(s);
      const exchange =
        usesBothHands(s) &&
        s.prop !== "None" &&
        s.interaction !== "High five" &&
        (local === contact ||
          route.some(
            (r) =>
              r.land === local ||
              r.launch === local ||
              Math.round((r.launch + r.land) / 2) === local,
          ));
      const reactions =
        s.ensemble?.flatMap((a, i) =>
          a.reaction &&
          local ===
            (a.reactionFrame ?? route.find((r) => r.i === i)?.land ?? contact)
            ? [i]
            : [],
        ) ?? [];
      if (exchange || reactions.length) {
        const {
          position: p,
          view: v,
          ensemble,
        } = evaluateFrame(s, local, w, h);
        const image = (omit?: "prop" | number) => {
          probe.width = w;
          probe.height = h;
          paint(canvasPainter(probe), w, h, s, local, omit);
          return probe.getContext("2d")!.getImageData(0, 0, w, h).data;
        };
        const original = image();
        const check = (
          id: "prop" | number,
          name: string,
          x: number,
          y: number,
          r: number,
        ) => {
          checks++;
          const q = rotatePoint(x - v.x, y - v.y, v.angle);
          const evidence = contribution(
            original,
            image(id),
            w,
            h,
            w / 2 + q.x * v.z,
            h / 2 + q.y * v.z,
            Math.max(3, r * v.z),
          );
          if (
            evidence.visible < 12 ||
            evidence.coverage < 0.08 ||
            evidence.contrast < 5
          )
            flag(
              `obscured-${id}-${local}`,
              `${name}: only ${evidence.visible} distinct pixels in the source shot at phone scale. Check overlap, focus and contrast.`,
            );
        };
        if (exchange)
          check(
            "prop",
            s.prop,
            p.x + p.scale * p.propX,
            p.y + p.scale * p.propY,
            40 * p.scale * (s.propScale ?? 1),
          );
        for (const a of ensemble)
          if (reactions.includes(a.i))
            check(
              a.i,
              `${a.scene.actor} reaction`,
              a.x + p.pan + a.size * a.rig.head.x,
              a.y + a.size * a.rig.head.y,
              48 * a.size,
            );
      }
      for (const target of ["Actor", "Prop"] as const) {
        if (target === "Prop" && c.scene.prop === "None") continue;
        const box = bounds(c.scene, local, w, h, target);
        const dx = (box.x - w / 2) * k.scale,
          dy = (box.y - h / 2) * k.scale;
        const x =
          w * (0.5 + k.x / 100) + dx * Math.cos(angle) - dy * Math.sin(angle);
        const y =
          h * (0.5 + k.y / 100) + dx * Math.sin(angle) + dy * Math.cos(angle);
        if (x < 0 || y < 0 || x > w || y > h)
          flag(`outside-${target}`, `${target} center is outside the frame`);
        else if (
          x < box.width * k.scale * 0.3 ||
          x > w - box.width * k.scale * 0.3 ||
          y < box.height * k.scale * 0.3 ||
          y > h - box.height * k.scale * 0.3
        )
          flag(
            `crop-${target}`,
            `Check ${target.toLowerCase()} crop near the picture edge`,
          );
      }
    });
  } catch (e) {
    signal.throwIfAborted();
    findings.push(
      finding(
        n,
        `Frame rendering stopped: ${String(e)}`,
        "render-failed",
        "Error",
      ),
    );
  }
  return {
    stage: "Visual QA",
    summary: `${n}/${total(t.clips)} composited frames · Canvas 320 px long edge · mean luma ${n ? (lum / n).toFixed(1) : "unavailable"} · ${checks} source-shot visibility comparisons`,
    findings,
  };
}
