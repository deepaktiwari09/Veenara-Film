import { environmentDefaults, environmentIdea } from "./engine/environment";
import type { Group, Scene } from "./model";
export type StudioSpec = {
  name: string;
  group: Group;
  defaults: Partial<Scene>;
  example?: string;
  describe?: (idea: string) => Partial<Scene>;
  hint: string;
};
export const studios: StudioSpec[] = [
  {
    name: "Environment Studio",
    group: "Environment",
    defaults: { ...environmentDefaults, sky: "#28306b" },
    example:
      "A warm study with a wide window overlooking a lake and village at sunset",
    describe: environmentIdea,
    hint: "Choose a landscape other than Classic for building and terrain controls. Room walls frame the view.",
  },
];
export const customFields = new Set(
  studios.flatMap((s) =>
    Object.keys(s.defaults).filter((k) => !["sky"].includes(k)),
  ),
);
