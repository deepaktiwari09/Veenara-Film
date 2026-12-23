import type { Painter } from "./animation";
import type { Scene } from "./scene";
export const environmentDefaults = {
  landscape: "Classic",
  buildings: "None",
  room: "Outside",
  architecture: "#403858",
  terrain: "#325664",
  horizon: 0,
  density: 6,
  windowWidth: 490,
} as const;

export function environmentIdea(idea: string): Partial<Scene> {
  const room = /study|library|books/i.test(idea)
    ? "Study"
    : /workshop|machine|laboratory/i.test(idea)
      ? "Workshop"
      : /gallery|room|museum/i.test(idea)
        ? "Gallery"
        : "Outside";
  const landscape = /sand|desert|dune/i.test(idea)
    ? "Dunes"
    : /lake|river|ocean|sea\b/i.test(idea)
      ? "Lake"
      : /tree|pines|forest|wood/i.test(idea)
        ? "Pines"
        : "Mountains";
  const buildings = /tower|city|skyline|skyscraper/i.test(idea)
    ? "Towers"
    : /village|town|house|cottage/i.test(idea)
      ? "Village"
      : "None";
  const sunset = /sunset|dusk|orange/i.test(idea),
    day = /day|morning|bright/i.test(idea);
  return {
    ...environmentDefaults,
    room,
    landscape,
    buildings,
    setting:
      room === "Workshop"
        ? "Laboratory"
        : buildings === "Towers"
          ? "City"
          : "Forest",
    sky: sunset ? "#923965" : day ? "#459ed1" : "#19204e",
    terrain:
      landscape === "Dunes"
        ? "#bd673f"
        : landscape === "Pines"
          ? "#204f46"
          : landscape === "Lake"
            ? "#246887"
            : "#534768",
    architecture: /warm|brick/i.test(idea) ? "#783941" : "#343350",
    density: /dense|busy|crowded/i.test(idea)
      ? 11
      : /sparse|lonely/i.test(idea)
        ? 3
        : 6,
    windowWidth: /panoram|wide/i.test(idea) ? 740 : 490,
  };
}
export function exterior(c: Painter, s: Scene) {
  const t = s.terrain ?? environmentDefaults.terrain,
    n = s.density ?? 6,
    wall = s.architecture ?? environmentDefaults.architecture,
    y = s.horizon ?? 0;
  c.save();
  c.translate(0, y);
  if (s.landscape === "Dunes") {
    for (let i = -5; i <= 5; i++) {
      c.dot(i * 245, 164 + Math.sin(i * 7) * 60, 335, t, 170);
      c.dot(i * 245, 196 + Math.sin(i * 7) * 60, 335, "#27153744", 170);
    }
  } else {
    for (let i = -8; i <= 8; i++) {
      const x = i * 163,
        h = -48 + Math.sin(i * 5) * 76;
      c.poly([x - 238, 210, x, h, x + 222, 210], t);
      c.poly([x, h, x + 222, 210, x + 44, 210], "#10152d66");
      c.poly([x - 38, h + 41, x, h, x + 39, h + 46, x + 7, h + 33], "#f8e9de");
    }
  }
  if (s.landscape === "Pines")
    for (let i = -n * 2; i <= n * 2; i++) {
      const x = (i * 560) / n,
        y = 35 * Math.sin(i * 7);
      c.rect(x - 6, y, 12, 310, "#211831");
      for (let j = 0; j < 3; j++)
        c.poly(
          [
            x - 65,
            y + 70 + j * 42,
            x,
            y - 88 + j * 42,
            x + 65,
            y + 70 + j * 42,
          ],
          "#112f37",
        );
    }
  if (s.buildings && s.buildings !== "None")
    for (let i = -n * 2; i <= n * 2; i++) {
      const x = (i * 540) / n,
        tower = s.buildings === "Towers",
        h = tower ? 145 + Math.cos(9 * i) * 105 : 62;
      c.rect(x - 35, 104 - h, 70, h, wall);
      if (!tower)
        c.poly([x - 45, 104 - h, x, 63 - h, x + 45, 104 - h], "#bd624e");
      for (let j = 0; j < h / 27; j++)
        for (let k = -1; k <= 1; k++)
          c.rect(
            x + 18 * k - 5,
            115 - h + j * 25,
            10,
            13,
            (i + j + k) % 4 ? "#ffe49f" : "#251932",
          );
    }
  if (s.landscape === "Lake") {
    c.rect(-1300, 104, 2600, 400, t);
    for (let i = 0; i < 85; i++)
      c.rect(
        ((i * 127) % 1600) - 800,
        108 + ((i * 47) % 180),
        19 + (i % 8) * 6,
        2,
        "#fff2ba77",
      );
  }
  c.restore();
}
export function interior(c: Painter, s: Scene) {
  if (!s.room || s.room === "Outside") return;
  const wall = s.architecture ?? "#403858",
    edge = (s.windowWidth ?? 490) / 2;
  c.rect(-1400, -1100, 2800, 880, wall);
  c.rect(-1400, 126, 2800, 480, wall);
  c.rect(-edge, -227, edge * 2, 10, "#ffcd95");
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.rect(edge, -280, 1400, 550, wall);
    c.rect(edge - 10, -225, 10, 358, "#ffcd95");
    c.rect(0, 121, edge + 20, 10, "#ffcd95");
    c.translate(edge + 20, 0);
    for (let i = 0; i < 4; i++) {
      const y = 108 - i * 88;
      if (s.room === "Study") {
        c.rect(0, y, 430, 10, "#251a32");
        for (let j = 0; j < 23; j++) {
          const h = 37 + ((17 * i + 13 * j) % 40);
          c.rect(
            j * 18,
            y - h,
            15,
            h,
            ["#da7954", "#328987", "#eac780"][(i + j) % 3],
            2,
          );
        }
      } else if (s.room === "Workshop") {
        c.rect(0, y - 72, 240, 76, "#172331", 8);
        for (let j = 0; j < 8; j++)
          c.dot(17 + j * 28, y - 38, 9, (i + j) % 3 ? "#43c99f" : "#f58b66");
      } else {
        c.rect(0, y - 77, 158, 78, "#fff1dc");
        c.rect(6, y - 71, 146, 66, s.sky);
        c.dot(35 + i * 20, y - 43, 20, "#f7af74");
      }
    }
    c.restore();
  }
}
