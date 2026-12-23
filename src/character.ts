import { z } from "zod";
import { anatomy, schema, type Scene } from "./engine/scene";
export const character = z.strictObject({
  ...schema.pick({
    actor: true,
    hair: true,
    skin: true,
    coat: true,
    glasses: true,
  }).shape,
  ...anatomy,
});
export type Character = z.infer<typeof character>;
export function look(scene: Scene) {
  return character.parse(
    Object.fromEntries(
      Object.keys(character.shape).map((k) => [k, scene[k as keyof Scene]]),
    ),
  );
}
export function characterRequest(s: Scene, idea: string) {
  return `Design an original editable cartoon character from the brief. Return only one JSON object matching ${JSON.stringify(z.toJSONSchema(character))}. Fill all anatomy fields. No commands, external tools or files. Input: ${JSON.stringify({ current: look(s), idea })}`;
}

const colors: Record<string, string> = {
  red: "#d64141",
  orange: "#ec6a39",
  gold: "#edbb41",
  yellow: "#ffdc63",
  green: "#35936b",
  blue: "#3682d3",
  teal: "#218e91",
  purple: "#844cc1",
  pink: "#ef79a4",
  black: "#282332",
  brown: "#784434",
  white: "#fff4df",
  silver: "#c9d1df",
  blonde: "#ecc570",
};
export function describe(idea: string): Partial<Character> {
  const patch: Partial<Character> = {};
  const name = idea.match(/\b(?:named|called)\s+([\p{L}'-]+)/iu);
  if (name) patch.actor = name[1];
  for (const [key, part] of [
    ["hair", "hair"],
    ["coat", "coat|shirt|jacket"],
    ["skin", "skin"],
  ] as const) {
    const match = idea
      .toLowerCase()
      .match(
        new RegExp(
          `(#[a-f0-9]{6}|\\b${Object.keys(colors).join("\\b|\\b")}) (?:${part})\\b`,
        ),
      );
    if (match) patch[key] = colors[match[1]] ?? match[1];
  }
  if (/\b(?:slim|slender)\b/i.test(idea)) patch.build = 0.76;
  if (/\b(?:broad|stocky)\b/i.test(idea)) patch.build = 1.32;
  if (/\btall\b/i.test(idea)) patch.torso = 1.25;
  if (/\bshort\b/i.test(idea)) patch.torso = 0.8;
  if (/\blong arms\b/i.test(idea)) patch.reach = 1.23;
  if (/\b(?:big|large) head\b/i.test(idea)) patch.headSize = 1.25;
  if (/\bfreckles\b/i.test(idea))
    patch.freckles = !/\bno freckles\b/i.test(idea);
  for (const [key, values] of [
    ["face", ["Oval", "Square", "Soft"]],
    ["eyes", ["Wide", "Narrow", "Round"]],
    ["ears", ["Small", "Pointed", "Round"]],
    ["nose", ["Button", "Angular", "None"]],
    ["glasses", ["round", "square", "none"]],
  ] as const) {
    for (const v of values)
      if (
        new RegExp(
          `\\b${v.toLowerCase() === "none" ? "no" : v} ${key}\\b`,
          "i",
        ).test(idea)
      )
        Object.assign(patch, { [key]: v });
  }
  if (!Object.keys(patch).length)
    throw Error(
      "Try a named character, a color and clothing, or a feature from the controls.",
    );
  return character.partial().parse(patch);
}
