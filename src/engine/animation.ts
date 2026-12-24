import { fps, type Scene } from "./scene";
import type { pose } from "./stage";
import { evaluateFrame } from "./frame";
import { blurAt } from "./camera";
import { daylight, groundLight, toon, type Light } from "./lighting";
import { effectLayer } from "./effects";
import { outdoors, gears } from "./living";
import { paintWorld } from "./world";
import { drawProp } from "./props";
import { exterior, interior } from "./environment";
import { legs } from "./motion";
import { faceAt } from "./expression";
import { castActor } from "./cast";
import { raster3 } from "./raster3";
import { sleeves } from "./rig";
import { backHair, clothes, accessory, hat } from "./wardrobe";

// Backends receive resolved geometry in painter order, never editor state.
export interface Painter {
  pixels?(rgba: Uint8Array): void;
  blur?(pixels: number): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate(radians: number): void;
  opacity(value: number): void;
  sky(top: string, middle: string, bottom: string): void;
  rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    radius?: number,
  ): void;
  dot(
    x: number,
    y: number,
    radius: number,
    color: string,
    vertical?: number,
  ): void;
  line(
    x: number,
    y: number,
    x2: number,
    y2: number,
    width: number,
    color: string,
  ): void;
  poly(points: number[], color: string): void;
  halo(x: number, y: number, radius: number, color: string): void;
  ring(
    x: number,
    y: number,
    radius: number,
    width: number,
    color: string,
  ): void;
  caption(
    text: string,
    x: number,
    y: number,
    size: number,
    maxWidth: number,
    outline: number,
    ink: string,
  ): void;
}
export function paint(
  c: Painter,
  w: number,
  h: number,
  s: Readonly<Scene>,
  f: number,
  omit?: "prop" | number,
) {
  if (!Number.isSafeInteger(f) || f < 0 || f >= s.frames)
    throw RangeError("Invalid source frame");
  if (s.space) {
    if (!c.pixels)
      throw Error("This renderer cannot present a depth-buffered frame.");
    c.pixels(raster3(s.space, f, w, h).rgba);
    overlay(c, w, h, s, f);
    return;
  }
  const t = f / fps;
  const ink = "#17182d",
    gold = "#ffbb76",
    paper = "#fff0cf";

  const sun = daylight(s);
  if (s.backdrop === "Custom") c.sky(s.sky, s.sky, ink);
  else c.sky(sun.top, sun.middle, ink);
  const { position, view, light, world, ensemble } = evaluateFrame(s, f, w, h);
  const {
    z,
    pan,
    x: actorX,
    y: actorY,
    scale,
    interaction: pair,
    propX,
    propY,
  } = position;
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(view.z, view.z);
  c.rotate(view.angle);
  c.translate(-view.x, -view.y);
  c.blur?.(blurAt(s, "Background", view.z));
  c.translate(pan * 0.55, 0);
  c.translate(view.parallax, 0);
  if (s.backdrop !== "Custom") {
    if (sun.stars)
      for (let i = 0; i < 190; i++)
        c.dot(
          ((i * 353) % 1900) - 950,
          ((i * 137) % 750) - 540,
          1 + (i % 3) * 0.45,
          `rgba(255,242,204,${0.55 + 0.38 * Math.sin(i + t)})`,
        );
    c.halo(
      sun.x,
      sun.y,
      175,
      sun.color === paper ? "#ffe3b885" : sun.color + "85",
    );
    c.dot(sun.x, sun.y, 52, sun.color);
    if (s.landscape && s.landscape !== "Classic") {
      exterior(c, s);
      outdoors(c, s, f);
    } else {
      for (let i = -12; i < 12; i++) {
        let x = i * 90,
          y = 60 + Math.cos(i * 27) * 45;
        if (s.setting === "City") {
          c.rect(x, y - 82, 86, 600, "#362947");
          for (let j = 0; j < 30; j++)
            c.rect(
              x + 8 + (j % 5) * 15,
              y - 70 + Math.floor(j / 5) * 21,
              7,
              11,
              (i + j) % 3 ? gold : "#6f4661",
            );
        } else {
          c.poly([x - 150, 240, x, y - 100, x + 200, 240], "#534768");
          c.poly(
            [x - 60, y + 36, x, y - 100, x + 80, y + 36, x + 5, y - 6],
            "#a38598",
          );
        }
      }
      for (let i = -35; i < 35; i++) {
        const x = i * 30,
          y = 125 + Math.cos(7 * i) * 16;
        const a = s.setting === "Forest" ? 5 + 3 * Math.sin(i) : 1;
        for (let j = 0; j < 3; j++)
          c.poly(
            [
              x - 25 * a,
              y + j * 27,
              x,
              y + (j * 27 - 80) * a,
              x + 25 * a,
              y + j * 27,
            ],
            s.setting === "Forest" ? "#163f46" : "#302841",
          );
      }
      outdoors(c, s, f);
      if (s.setting === "Observatory" || s.setting === "Laboratory") {
        c.ring(0, 70, 350, 50, ink);
        for (let i = -5; i <= 5; i++)
          c.rect(i * 225 - 112, -900, 13, 1200, "#17182d9c");
        for (let k of [-1, 1]) {
          c.save();
          c.scale(k, 1);
          c.rect(297, -500, 650, 1220, ink);
          for (let j = 0; j < 6; j++) {
            const y = 160 - j * 94;
            c.rect(276, y, 500, 13, "#815064");
            for (let i = 0; i < 10; i++) {
              const x = 296 + i * 30,
                b = 33 + ((i * 31 + j * 19) % 51);
              c.rect(
                x,
                y - b,
                25,
                b,
                ["#c26651", "#376075", "#744563", "#d09a69"][(i + j) % 4],
                3,
              );
              c.rect(x + 1, y - b + 8, 23, 3, gold);
            }
          }
          c.rect(186, 84, 110, 130, "#292039", 9);
          c.rect(196, 94, 89, 43, "#477683", 5);
          for (let i = 0; i < 10; i++)
            c.rect(204 + i * 7, 116, 4, Math.sin(t * 4 + i) * 14, s.glow);
          for (let i = 0; i < 3; i++)
            c.dot(214 + i * 26, 158, 8, i === 0 ? gold : "#524663");
          c.restore();
        }
        if (s.setting === "Observatory") {
          c.save();
          c.translate(-213, 28);
          c.line(0, 0, -55, 180, 12, ink);
          c.line(0, 0, 54, 180, 12, ink);
          c.rotate(0.45);
          c.rect(-117, -24, 153, 48, ink, 8);
          c.rect(-106, -21, 115, 30, "#456682", 6);
          c.rect(-117, -32, 20, 64, gold, 5);
          c.rect(22, -13, 58, 26, ink, 6);
          c.dot(0, 10, 15, gold);
          c.restore();
        }
      }
    }
    interior(c, s);
    gears(c, s, f);
    c.rect(-1200, 191, 2400, 950, ink);
  }
  paintWorld(c, s, f, pan, world, false, light);
  c.translate(-view.parallax, 0);
  c.blur?.(blurAt(s, "Actor", view.z));
  function extras(front: boolean) {
    for (const a of ensemble) {
      if (a.front !== front || a.i === omit) continue;
      const x = a.x + pan * 0.45;
      c.save();
      c.translate(x, a.y);
      c.scale(a.size, a.size);
      for (const foot of a.rig.feet)
        if (foot.y > 175) c.dot(foot.x, 196, 23, "#09091d", 5);
      castActor(
        c,
        a.scene,
        f,
        light ? { ...light, direction: light.x < x ? -1 : 1 } : null,
        a.goal,
      );
      c.restore();
    }
  }
  extras(false);
  if (s.castMode !== "Off screen") {
    groundLight(c, s, position, light);
    if (light && (s.reflection ?? 0.26) > 0) {
      c.save();
      c.opacity(s.reflection ?? 0.26);
      const feet = position.rig
        ? 196
        : 42 + (s.torso ?? 1) * 225 + (position.motion.moving ? 120 : 0);
      c.translate(
        light.actorX,
        191 + Math.max(feet * scale, 191 - actorY) * 0.28,
      );
      c.scale(scale, -0.28 * scale);
      actor(c, s, f, position, null);
      if (pair && position.partner) {
        c.translate(pair.distance, position.partner.rise);
        c.scale(-1, 1);
        castActor(c, position.partner.scene, f, null, position.partner.goal);
      }
      c.restore();
    }
    if (s.behindActor) effectLayer(c, s, f, position);
    c.save();
    c.translate(actorX - pan * 0.55, actorY);
    c.scale(scale, scale);
    if (pair) {
      c.save();
      if (pair.strike) {
        c.translate(pair.targetX, pair.targetY);
        c.rotate(pair.after * 3);
        drawProp(
          c,
          {
            ...s,
            prop: s.targetProp ?? "Orb",
            glow: s.targetColor ?? "#f5b767",
            finish: "Glow",
          },
          f,
        );
      } else {
        c.translate(pair.distance, position.partner?.rise ?? 0);
        c.scale(-1, 1);
        const partner: Scene = position.partner?.scene ?? {
          ...s,
          puppet: undefined,
          interaction: "Off",
          hair: s.partnerHair ?? "#543628",
          coat: s.partnerCoat ?? "#ad4256",
          prop: "None",
          lipMode: "Off",
          stimulus: "None",
          attention: "Right",
          mood: pair.flash ? "Happy" : s.mood,
          ik: false,
        };
        actor(
          c,
          partner,
          f,
          {
            ...position,
            goal: position.partner?.goal,
            px: pair.partnerX,
            hand: pair.partnerY,
          },
          light
            ? {
                ...light,
                direction:
                  light.x < light.actorX + pair.distance * scale ? 1 : -1,
              }
            : null,
        );
      }
      c.restore();
    }
    actor(c, s, f, position, light);
    if (position.obstacle) {
      const b = position.obstacle;
      c.save();
      c.translate((b.x + pan - actorX) / scale, (b.y - actorY) / scale);
      c.scale(1 / scale, 1 / scale);
      drawProp(c, { ...s, prop: "Orb", glow: "#ffb758", finish: "Metal" }, f);
      c.restore();
    }
    if (pair?.flash && (!position.partner || s.interaction === "High five")) {
      c.save();
      c.translate(
        pair.strike
          ? pair.targetX - 31
          : s.interaction === "High five"
            ? pair.px
            : propX,
        s.interaction === "High five" ? pair.hand : propY,
      );
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        c.line(0, -38, 0, -38 - 27 * pair.flash, 4, gold);
      }
      c.restore();
    }
    if (
      omit !== "prop" &&
      !position.relay &&
      s.prop !== "None" &&
      s.interaction !== "High five"
    ) {
      c.translate(propX, propY);
      c.rotate(((s.propAngle ?? 0) * Math.PI) / 180);
      c.scale(s.propScale ?? 1, s.propScale ?? 1);
      drawProp(c, s, f);
    }
    c.restore();
  }
  extras(true);
  if (position.relay && omit !== "prop") {
    c.save();
    c.translate(actorX - pan * 0.55 + propX * scale, actorY + propY * scale);
    c.rotate(((s.propAngle ?? 0) * Math.PI) / 180);
    const size = scale * (s.propScale ?? 1);
    c.scale(size, size);
    drawProp(c, s, f);
    c.restore();
  }
  c.blur?.(blurAt(s, "Foreground", view.z));
  c.translate(-view.parallax * 0.7, 0);
  paintWorld(c, s, f, pan, world, true, light);
  c.translate(view.parallax * 0.7, 0);
  if (!s.behindActor || s.castMode === "Off screen")
    effectLayer(c, s, f, position);
  c.blur?.(0);
  c.restore();
  overlay(c, w, h, s, f);
}

function actor(
  c: Painter,
  s: Scene,
  f: number,
  { motion, lift, px, hand, bones, goal }: ReturnType<typeof pose>,
  light: Light,
) {
  if (s.puppet) return castActor(c, s, f, light, goal);
  const ink = "#17182d",
    paper = "#fff0cf",
    t = f / fps;
  if (motion.moving) legs(c, s, motion);
  const bob = Math.sin(3 * t) * 3;
  const build = s.build ?? 1,
    reach = s.reach ?? 1,
    elbow = 90 * reach;
  if (bones) sleeves(c, s, bones);
  else {
    c.line(
      -50 * build,
      74,
      -86 * reach - motion.swing * 44,
      174 * reach,
      44,
      ink,
    );
    c.line(
      -50 * build,
      74,
      -86 * reach - motion.swing * 44,
      174 * reach,
      35,
      s.coat,
    );
    c.line(54 * build, 79, elbow, 122, 47, ink);
    c.line(elbow, 122, px, hand, 45, ink);
    c.line(54 * build, 79, elbow, 122, 36, s.coat);
    c.line(elbow, 122, px, hand, 34, s.coat);
  }
  c.save();
  c.translate(0, 42);
  c.scale(build, s.torso ?? 1);
  c.translate(0, -42);
  c.rect(-78, 42, 155, 225, ink, 52);
  c.rect(-72, 48, 143, 213, s.coat, 48);
  clothes(c, s);
  toon(c, light, false);
  c.restore();
  c.dot(0, 39, 24, s.skin, 34);
  accessory(c, s, f);
  c.save();
  c.translate(0, -42 + bob);
  const face = faceAt(s, f);
  c.translate(face.behavior.dx, face.behavior.dy);
  c.rotate(face.behavior.tilt);
  c.translate(motion.nod * 32, motion.nod * 28);
  c.rotate(motion.nod * 0.48 + motion.swing * 0.045 + motion.inertia);
  c.rotate(
    -0.08 + lift * 0.09 + (s.ik ? ((s.headTilt ?? 0) * Math.PI) / 180 : 0),
  );
  const head = s.headSize ?? 1;
  c.translate(0, 64);
  c.scale(head, head);
  c.translate(0, -64);
  backHair(c, s, f);
  c.dot(0, -8, 92, ink, 96);
  c.dot(0, -8, 87, s.hair, 91);
  if (s.ears === "Pointed") {
    c.poly([-53, 20, -112, -1, -84, 49, -52, 55], ink);
    c.poly([-54, 25, -100, 10, -80, 44, -54, 48], s.skin);
  } else {
    const ear = s.ears === "Small" ? 13 : 20;
    c.dot(-70, 30, ear, ink);
    c.dot(-70, 30, ear - 5, s.skin);
  }
  const radius = s.face === "Square" ? 27 : s.face === "Oval" ? 72 : 61;
  c.rect(-62, -59, 144, 145, ink, radius);
  c.rect(-57, -54, 134, 135, s.skin, radius - 5);
  toon(c, light, true);
  c.dot(-29, 40, 19, "#c2494c66", 8);
  c.dot(65, 40, 11, "#c2494c66", 7);
  if (s.freckles)
    for (const x of [-39, -31, -23, 57, 64, 71])
      c.dot(x, 40 + (x % 3) * 2, 1.9, "#602423ac");
  if (s.hairstyle === "Crop") c.rect(-59, -70, 134, 35, s.hair, 15);
  else if (s.hairstyle === "Curls")
    for (let i = -2; i < 4; i++)
      c.dot(i * 23, -50 + Math.sin(i * 2) * 7, 21, s.hair);
  else {
    c.dot(-36, -45, 49, s.hair, 35);
    c.dot(14, -60, 38, s.hair, 23);
  }
  hat(c, s);
  c.line(-65, 10, -30, 14, 7, ink);
  c.line(21, 14, 39, 14, 6, ink);
  const { mood, raise } = face.behavior;
  for (const x of [-6, 56]) {
    if (s.glasses === "round") {
      c.dot(x, 15, 31, ink);
      c.dot(x, 15, 26, paper);
    } else if (s.glasses === "square") {
      c.rect(x - 29, -11, 58, 53, ink, 12);
      c.rect(x - 24, -6, 48, 43, paper, 9);
    }
    const { blink } = face;
    c.dot(
      x + face.x,
      17 - 4 * lift + face.y,
      s.eyes === "Wide" ? 13 : 9,
      ink,
      blink ? 1 : s.eyes === "Narrow" ? 6 : 14,
    );
    if (!blink) c.dot(x + face.x + 3, 11 - 4 * lift + face.y, 3, "#fff");
    const slope = (mood === "Angry" ? 9 : -5) * (x < 0 ? 1 : -1) * face.emotion;
    c.line(x - 14, -24 - slope - raise, x + 10, -24 + slope - raise, 6, ink);
  }
  if (s.nose === "Button") c.dot(27, 36, 6, "#82382999", 4);
  if (s.nose === "Angular") c.poly([25, 24, 36, 39, 23, 41], "#82382999");
  if (face.mouth !== null) {
    const open = face.mouth,
      r = 1.7 + open * 12;
    c.dot(
      26,
      57,
      13 + (mood === "Happy" ? 5 * face.emotion : 0) - 3 * open,
      ink,
      r,
    );
    if (open > 0.3)
      c.dot(26, 57 + r * 0.45, 7, r > 10 ? "#ef8491" : "#c55769", r * 0.27);
    if (open > 0.55) c.line(20, 57 - r * 0.55, 32, 57 - r * 0.55, 3, paper);
  } else if (mood === "Happy") {
    c.dot(26, 57, 18, ink, 2 + 8 * face.emotion);
    if (face.emotion > 0.3)
      c.line(
        13,
        57 - 6 * face.emotion,
        39,
        57 - 6 * face.emotion,
        5 * face.emotion,
        paper,
      );
  } else if (mood === "Shocked") c.dot(26, 56, 10, ink, 2 + 12 * face.emotion);
  else c.line(18, 58, 35, 56, 4, ink);
  c.restore();
  c.dot(px, hand, 21, ink);
  c.dot(px, hand, 16, s.skin);
}

export function overlay(
  c: Pick<Painter, "caption" | "opacity" | "rect">,
  w: number,
  h: number,
  s: Readonly<Scene>,
  f: number,
) {
  if (s.caption && s.space?.titles) {
    const title = s.space.titles.find((t) => f >= t.from && f < t.to);
    if (title)
      c.caption(
        title.text,
        w / 2,
        h * 0.88,
        Math.min(w * 0.031, h * 0.05),
        w * 0.92,
        h * 0.01,
        "#101626",
      );
  } else if (s.caption && s.script.trim() && f < (s.sourceSpan ?? s.frames)) {
    const u = f / Math.max(1, (s.sourceSpan ?? s.frames) - 1);
    const words = s.script.trim().split(/\s+/),
      start = Math.floor(u * 0.999 * Math.ceil(words.length / 4)) * 4;
    const text = words.slice(start, start + 4).join(" ");

    c.caption(
      text,
      w / 2,
      h * 0.84,
      Math.min(w * 0.055, h * 0.062),
      w * 0.9,
      h * 0.012,
      "#17182d",
    );
  }
  if (s.fade) {
    c.opacity(Math.max(0, 1 - Math.min(f, s.frames - 1 - f) / 9));
    c.rect(0, 0, w, h, "black");
    c.opacity(1);
  }
}
