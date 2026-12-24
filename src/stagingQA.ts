import { sizes, type Timeline } from "./model";
import { evaluateFrame } from "./engine/frame";
import { sourceAt } from "./engine/remap";
import { rotatePoint } from "./engine/camera";
import { worldAt } from "./engine/physics";
import { usesBothHands } from "./engine/interaction";
import { relayPlan } from "./engine/ensemble";
import type { Finding, Report } from "./quality";

// Composition evidence is advisory: a deliberate crop or repetition may serve a gag.
export function stagingQA(t: Timeline): Report {
  const [w, h] = sizes[t.ratio],
    findings: Finding[] = [];
  let at = 0,
    previous = "";
  let last = new Map<string, { x: number; y: number }>();
  for (const c of t.clips) {
    const s = c.scene;
    if (c.media || s.space) {
      at += c.end - c.start;
      previous = "";
      last.clear();
      continue;
    }
    const flag = (code: string, message: string, frame = at) =>
      findings.push({ code, message, frame, severity: "Review" });
    const signature = JSON.stringify([
      s.actor,
      s.partner?.name,
      s.ensemble,
      s.interaction,
      s.cue,
      s.duration,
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
    for (const n of worldAt(s, sourceAt(c, c.start))) {
      const prev = last.get(n.id);
      if (prev && !n.hidden && Math.hypot(n.x - prev.x, n.y - prev.y) > 25)
        flag(
          "world-jump",
          `${n.name} jumps at the cut. Check the final world or confirm a deliberate reset.`,
        );
    }
    last = new Map(
      worldAt(s, sourceAt(c, c.end - 1))
        .filter((n) => !n.hidden)
        .map((n) => [n.id, n]),
    );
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
    const wanted = new Set(
      (s.ensemble ?? []).map((a) => a.reactionFrame ?? a.receiveAt ?? contact),
    );
    if (usesBothHands(s)) wanted.add(contact);
    const route = relayPlan(s);
    for (const r of route) wanted.add(r.land);
    for (let i = c.start; i < c.end && wanted.size; i++)
      if (wanted.delete(sourceAt(c, i))) frames.add(i);
    s.ensemble?.forEach((a, i) => {
      if (a.receiveAt === undefined) return;
      if (!route.some((r) => r.i === i))
        flag(
          "invalid-relay",
          `${a.name}: inactive catch. Check prop, release order and shot length.`,
        );
      else if (wanted.has(a.receiveAt))
        flag(
          "trimmed-relay",
          `${a.name}: the trim or speed map skips the catch.`,
        );
    });
    if (usesBothHands(s) && wanted.has(contact))
      flag(
        "missed-contact",
        "The trim or speed map skips hand contact. Include the contact frame.",
      );
    let faces = 0,
      visible = 0;
    for (const i of frames) {
      const f = sourceAt(c, i);
      const { view: v, position: p, ensemble } = evaluateFrame(s, f, w, h);
      const inside = (x: number, y: number) => {
        const q = rotatePoint(
          p.x + x * p.scale - v.x,
          p.y + y * p.scale - v.y,
          v.angle,
        );
        return Math.abs(q.x * v.z) < w * 0.47 && Math.abs(q.y * v.z) < h * 0.47;
      };
      for (const a of ensemble) {
        const member = s.ensemble![a.i];
        if (
          member.reaction &&
          f === (member.reactionFrame ?? member.receiveAt ?? contact) &&
          !inside(
            (a.x + p.pan + a.rig.head.x * a.size - p.x) / p.scale,
            (a.y + a.rig.head.y * a.size - p.y) / p.scale,
          )
        )
          flag(
            "unseen-reaction",
            `${member.name} reacts outside the safe frame. Move the performer or widen the shot.`,
            at + i - c.start,
          );
      }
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
