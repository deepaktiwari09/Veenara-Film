import { graphic, type Graphic } from "./engine/graphics";
import { length, sizes, total, type Timeline } from "./model";
export function explainer(t: Timeline) {
  let at = 0;
  return t.clips.map((c, i) => {
    const g = graphic.parse({
      at,
      frames: length(c),
      kind: "Title",
      text: c.scene.title.slice(0, 140),
      subtitle: c.scene.script.slice(0, 160),
      size: 5,
      x: 50,
      y: 50,
      targetX: 50,
      targetY: 70,
      ink: "#ffffff",
      accent: c.scene.glow,
      panel: "#11172a",
      motion: i ? "Slide" : "Pop",
    });
    at += length(c);
    return g;
  });
}
const escape = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export function hyperProject(t: Timeline, items: Graphic[]) {
  const [w, h] = sizes[t.ratio],
    n = total(t.clips);
  const dimensions = `data-width="${w}" data-height="${h}"`;
  const variables: object[] = [],
    scenes: string[] = [],
    lanes: number[] = [];
  const hosts = items
    .filter((g) => g.at < n)
    .map((item, i) => {
      const g = graphic.parse(item),
        name = `beat${i}`,
        duration = Math.min(g.frames, n - g.at) / 30;
      let lane = lanes.findIndex((end) => end <= g.at);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = g.at + g.frames;
      const px = (Math.min(w, h) * g.size) / 100;
      const from =
        g.motion === "Slide"
          ? { x: -w * 0.24, opacity: 0 }
          : g.motion === "Pop"
            ? { scale: 0.65, opacity: 0 }
            : { opacity: g.motion === "Still" ? 1 : 0 };
      const copy = (key: "text" | "subtitle") => {
        const id = `${name}-${key}`;
        variables.push({
          id,
          type: "string",
          label: `${i + 1} ${key}`,
          default: g[key],
        });
        return `<div id="${id}" data-var-text="${id}">${escape(g[key])}</div>`;
      };
      const line =
        g.kind === "Callout"
          ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><line x1="${g.x}" y1="${g.y}" x2="${g.targetX}" y2="${g.targetY}" stroke="${g.accent}" stroke-width=".45"/></svg>`
          : "";
      scenes.push(`<template>
<style>#root{position:absolute;inset:0;overflow:hidden}#${name}-panel{position:absolute;left:${g.x}%;top:${g.y}%;translate:-50% -50%;width:max-content;max-width:76%;overflow-wrap:anywhere;padding:.4em .6em;border-radius:.2em;background:${g.panel};color:${g.ink};font:700 ${px}px system-ui;text-align:${g.kind === "Lower third" ? "left" : "center"};border-left:.13em solid ${g.accent}}#${name}-subtitle{font-size:.56em;font-weight:500}</style>
<div id="root" data-composition-id="${name}" ${dimensions}>
<div id="${name}-clip" class="clip" data-start="0" data-duration="${duration}" data-track-index="0">
<div id="${name}-art" style="position:absolute;inset:0">${line}<div id="${name}-panel">${copy("text")}${copy("subtitle")}</div></div></div></div>
<script>
{
const tl=gsap.timeline({paused:true});
tl.fromTo("#${name}-art",${JSON.stringify(from)},{x:0,scale:1,opacity:1,duration:${Math.min(0.32, duration * 0.4)},ease:"power3.out"},0);
tl.to("#${name}-art",{opacity:${g.motion === "Still" ? 1 : 0},duration:${Math.min(0.2, duration * 0.3)}},${duration - Math.min(0.2, duration * 0.3)});
window.__timelines["${name}"]=tl;
}
</script></template>`);
      return `<div id="${name}" class="clip" data-composition-id="${name}" data-composition-src="compositions/${name}.html" data-start="${g.at / 30}" data-duration="${duration}" data-track-index="${lane + 1}" data-track-kind="graphics" style="position:absolute;inset:0;z-index:${i + 1}" ${dimensions}></div>`;
    });
  if (!hosts.length) throw Error("No visible graphics");
  const index = `<!doctype html><html data-composition-variables='${escape(JSON.stringify(variables))}'><head><meta charset="utf-8"><script src="assets/gsap.min.js"></script><style>body{margin:0}#root{position:relative;width:${w}px;height:${h}px;background:#0b1020;overflow:hidden}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${n / 30}" ${dimensions}>${hosts.join("\n")}</div>
<script>window.__timelines=window.__timelines||{};window.__timelines.main=gsap.timeline({paused:true});</script></body></html>`;
  return { index, scenes, manifest: JSON.stringify(items, null, 2) };
}
