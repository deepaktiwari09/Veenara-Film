import { sizes, type Timeline } from "./model";
import { pose } from "./engine/stage";
import { sourceAt } from "./engine/remap";
import { observations } from "./qualityShots";
import type { Report, Finding } from "./quality";
export function animationQA(t: Timeline): Report {
  const findings: Finding[] = [],
    [w, h] = sizes[t.ratio];
  const ends = new Map<
    number,
    {
      frame: number;
      actor: string;
      setting: string;
      x: number;
      y: number;
      prop: string;
      px: number;
      py: number;
    }
  >();
  let frames = 0,
    contacts = 0;
  for (const shot of observations(t)) {
    if (shot.scene.space) continue;
    const s = shot.scene,
      seen = new Set<string>();
    const feet = new Map<number, { x: number; frame: number }>();
    let previous: ReturnType<typeof pose> | undefined,
      oldFrame = -1;
    let hit = false,
      released = false,
      found = false;
    for (let out = shot.start; out < shot.end; out++) {
      const frame = shot.at + out - shot.start,
        f = sourceAt(shot, out),
        p = pose(s, f, w, h);
      const x = p.x - p.pan,
        y = p.y,
        prop = s.prop === "None" ? (p.rig?.item ?? "None") : s.prop,
        px = x + p.propX * p.scale,
        py = y + p.propY * p.scale;
      frames++;
      function warn(code: string, text: string, when = frame) {
        if (seen.has(code)) return;
        seen.add(code);
        findings.push({
          frame: when,
          code,
          severity: "Review",
          message: `V${shot.lane} · ${s.actor} · ${text}`,
        });
      }
      const prev = ends.get(shot.lane);
      if (
        out === shot.start &&
        prev &&
        prev.frame === frame - 1 &&
        prev.actor === s.actor &&
        prev.setting === s.setting
      ) {
        if (Math.hypot(x - prev.x, y - prev.y) > 90)
          warn("body-jump", "Body position jumps across a same-location cut");
        if (
          prop !== "None" &&
          prop === prev.prop &&
          Math.hypot(px - prev.px, py - prev.py) > 130
        )
          warn("prop-jump", "Prop changes position abruptly at the cut");
      }
      if (out === shot.end - 1)
        ends.set(shot.lane, {
          frame,
          actor: s.actor,
          setting: s.setting,
          x,
          y,
          prop,
          px,
          py,
        });
      if (
        p.rig
          ? ["Walk", "Run", "Sneak"].includes(p.rig.action)
          : p.motion.moving
      ) {
        for (const side of [-1, 1]) {
          const sole = p.rig?.feet[side === -1 ? 0 : 1];
          const step = side * p.motion.swing;
          if (sole ? 196 - sole.y > 1.2 : step > 0) {
            feet.delete(side);
            continue;
          }
          const foot =
            x +
            p.scale * (sole?.x ?? side * 32 + step * (p.motion.run ? 68 : 44));
          const plant = feet.get(side);
          if (!plant) feet.set(side, { x: foot, frame });
          else if (frame - plant.frame >= 2 && Math.abs(foot - plant.x) > 14)
            warn(
              "foot-slide",
              `Planted foot drifts ${Math.round(Math.abs(foot - plant.x))} stage units; check stride and travel`,
              plant.frame,
            );
        }
      } else feet.clear();
      if (
        previous &&
        Math.abs(f - oldFrame) === 1 &&
        Math.abs(y - previous.y) > 35
      )
        warn("weight", "Abrupt vertical displacement; inspect weight transfer");
      if (p.interaction?.flash === 1) found = true;
      const free =
        s.simulation &&
        s.simulation !== "Off" &&
        f >= (s.releaseFrame ?? 0) &&
        (!p.interaction || !s.interaction || s.interaction === "Off");
      if (free && s.prop !== "None") {
        released = true;
        if (p.contacts?.body || p.contacts?.world) hit = true;
        if (p.contacts && Object.keys(p.contacts).length && oldFrame !== f)
          contacts++;
        const radius = 36 * p.scale * (s.propScale ?? 1);
        if (py + radius > 193 || Math.abs(px) + radius > 392)
          warn("penetration", "Released object crosses a stage boundary");
        if (
          p.obstacle &&
          Math.hypot(px - p.obstacle.x, py - p.obstacle.y) <
            radius + p.obstacle.radius - 2
        )
          warn("overlap", "Collision bodies overlap beyond tolerance");
        if ((s.gravity ?? 960) < 150)
          warn("gravity", "Low gravity; verify floating is intentional");
      } else if (
        !p.interaction &&
        s.prop !== "None" &&
        s.action !== "Float" &&
        (!s.attachment ||
          s.attachment === "Right hand" ||
          s.attachment === "Left hand")
      ) {
        const left = s.attachment === "Left hand";
        const wrist = left
          ? (p.rig?.hands[0] ??
            p.bones?.left.wrist ?? {
              x: -86 * (s.reach ?? 1) - p.motion.swing * 44,
              y: 174 * (s.reach ?? 1),
            })
          : { x: p.px, y: p.hand };
        const gap = Math.hypot(p.propX - wrist.x, p.propY + 42 - wrist.y);
        if (gap > 36 * (s.propScale ?? 1))
          warn("grip", `Grip offset ${Math.round(gap)} exceeds prop radius`);
      }
      previous = p;
      oldFrame = f;
    }
    if (released && s.simulation === "Collision" && !hit)
      warnMissing("missed-collision", "No object strike in visible simulation");
    if (s.interaction && s.interaction !== "Off" && !found)
      warnMissing(
        "missed-contact",
        "Contact frame absent from the visible edit",
      );
    function warnMissing(code: string, message: string) {
      findings.push({
        frame: shot.at,
        code,
        severity: "Review",
        message: `V${shot.lane} · ${s.actor} · ${message}`,
      });
    }
  }
  return {
    stage: "Animation QA",
    summary: `${frames} generated layer frames · ${contacts} impact frames · world-space motion checks`,
    findings,
  };
}
