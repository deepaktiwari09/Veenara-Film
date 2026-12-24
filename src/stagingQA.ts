import { sizes, type Timeline } from "./model";
import { evaluateFrame } from "./engine/frame";
import { sourceAt } from "./engine/remap";
import { rotatePoint } from "./engine/camera";
import type { Finding, Report } from "./quality";

// Composition evidence is advisory: a deliberate crop or repetition may serve a gag.
export function stagingQA(t: Timeline): Report {
  const [w, h] = sizes[t.ratio],
    findings: Finding[] = [];
  let at = 0,
    previous = "";
  for (const c of t.clips) {
    const s = c.scene;
    if (c.media) {
      at += c.end - c.start;
      previous = "";
      continue;
    }
    const flag = (code: string, message: string, frame = at) =>
      findings.push({ code, message, frame, severity: "Review" });
    const signature = JSON.stringify([
      s.actor,
      s.partner?.name,
      s.acting,
      s.action,
      s.mood,
      s.castBeats,
      s.prop,
      s.world,
      s.setting,
      s.camera,
      s.direction,
      s.flight,
      s.x,
      s.y,
    ]);
    if (signature === previous && (!s.flight || s.flight === "Off"))
      flag(
        "repeat-blocking",
        "Same staging as the last beat. Check whether the story advances on mute.",
      );
    previous = signature;
    if (s.partner && (!s.puppet || s.partner.name === s.actor))
      flag(
        "partner-identity",
        "Verify the lead and partner are distinct modular characters.",
      );
    if (
      s.partner &&
      (s.interaction === "Pass" || s.interaction === "Catch") &&
      s.prop === "None"
    )
      flag("empty-exchange", "Choose a scene prop for the handoff.");
    const contact = (s.cue ?? 0) + (s.duration ?? 24);
    const frames = new Set([
      c.start,
      Math.floor((c.start + c.end - 1) * 0.5),
      c.end - 1,
    ]);
    if (s.partner)
      for (let i = c.start; i < c.end; i++)
        if (sourceAt(c, i) === contact) {
          frames.add(i);
          break;
        }
    let faces = 0,
      visible = 0;
    for (const i of frames) {
      const f = sourceAt(c, i);
      const { view: v, position: p } = evaluateFrame(s, f, w, h);
      const inside = (x: number, y: number) => {
        const q = rotatePoint(
          p.x + x * p.scale - v.x,
          p.y + y * p.scale - v.y,
          v.angle,
        );
        return Math.abs(q.x * v.z) < w * 0.47 && Math.abs(q.y * v.z) < h * 0.47;
      };
      if (p.rig) {
        faces++;
        if (inside(p.rig.head.x, p.rig.head.y)) visible++;
      }
      if (p.partner && p.interaction) {
        const b = p.partner.rig;
        faces++;
        if (
          inside(p.interaction.distance - b.head.x, b.head.y + p.partner.rise)
        )
          visible++;
        if (f === contact && s.interaction && s.interaction !== "Off") {
          const high = s.interaction === "High five";
          if (!inside(high ? p.px : p.propX, high ? p.hand : p.propY))
            flag(
              "hidden-contact",
              "Contact is outside the safe frame. Reframe the handoff.",
              at + i - c.start,
            );
          if (c.end - i < 6)
            flag(
              "reaction-hold",
              "Fewer than six frames remain after contact. Check the reaction hold.",
              at + i - c.start,
            );
        }
      }
    }
    if (faces && visible === 0 && s.direction !== "Insert")
      flag(
        "faces-outside",
        "No sampled face center is inside the safe frame. Check the acting beat.",
      );
    at += c.end - c.start;
  }
  return {
    stage: "Staging review",
    summary:
      "Sampled face framing, repeated blocking and contact readability. Confirm intent on muted playback.",
    findings,
  };
}
