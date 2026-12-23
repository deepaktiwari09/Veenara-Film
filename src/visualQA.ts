import { render } from "./render";
import { finding, type Report, type Finding } from "./quality";
import { type Timeline, total } from "./model";
import { bounds } from "./engine/stage";
import { sourceAt } from "./engine/remap";
import { evaluate } from "./engine/curves";
import { measure, flash } from "./pixelQA";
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
      if (c.media) return;
      const local = sourceAt(c, c.start + f - offsets[index]),
        k = evaluate(c.keys, local),
        angle = (k.rotation * Math.PI) / 180;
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
    summary: `${n}/${total(t.clips)} composited frames · Canvas 320 px long edge · mean luma ${n ? (lum / n).toFixed(1) : "unavailable"} · V1 subject bounds`,
    findings,
  };
}
