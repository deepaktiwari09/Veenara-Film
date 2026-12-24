import { clip, type Timeline } from "./model";
import { panelScene, type Panel } from "./boards";
export function animatic(
  t: Timeline,
  board: Panel[],
  keepAudio: boolean,
): Timeline {
  if (!board.length) throw Error("Save storyboard panels first");
  return {
    name: t.name + " · Animatic",
    ratio: t.ratio,
    script: t.script,
    board: structuredClone(board),
    tracks: keepAudio ? structuredClone(t.tracks ?? []) : [],
    clips: board.map((p) => {
      const scene = structuredClone(panelScene(p));
      const shot = clip({
        ...scene,
        lipMode: scene.script ? "Script" : "Off",
        caption: !!scene.script,
      });
      if (p.characterOrigin)
        shot.origins = { Character: { ...p.characterOrigin } };
      shot.notes = [
        `Script line ${p.line}: ${p.source}`,
        p.note,
        p.review ?? "",
      ].filter(Boolean);
      return shot;
    }),
  };
}
