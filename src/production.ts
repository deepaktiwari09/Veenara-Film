import { panels } from "./boards";
import { animatic } from "./animatic";
import { id, total, type Timeline, type Track, type Asset } from "./model";
import { generateCaptions, standard } from "./engine/captions";
import { currentLines } from "./writing";
import { inspect } from "./quality";
import type { Cue } from "./voices";
import { syncSpeech, type align } from "./align";

export type Recording = {
  length: number;
  track: Track;
  data: ReturnType<typeof align>;
};
export async function produce(
  source: Timeline,
  shots: number,
  frames: number,
  signal: AbortSignal,
  checkpoint: (s: string) => void,
  voice?: (cue: Cue) => Promise<Recording>,
  assets: Asset[] = [],
) {
  const lines = currentLines(source);
  if (
    !Number.isInteger(shots) ||
    shots < 1 ||
    shots > 300 ||
    !Number.isInteger(frames) ||
    frames < 1 ||
    frames > 18000
  )
    throw Error("Invalid production budget");
  const board = source.board ?? panels(source, assets);
  if (board.length > shots) throw Error("Shot budget exceeded");
  signal.throwIfAborted();
  if (!board.length)
    throw Error(
      source.board
        ? "Saved storyboard is empty. Rebuild it before production."
        : "Write a script first",
    );
  for (const panel of board) {
    const line = lines[panel.line - 1];
    if (
      panel.scene.castMode === "Off screen" &&
      panel.scene.backdrop === "Custom" &&
      !panel.scene.world?.some(
        (node) => !node.hidden && node.kind !== "Group" && node.kind !== "None",
      )
    )
      throw Error(
        `Line ${panel.line} has no visible subject. Open the storyboard and choose a character or setting.`,
      );
    if (
      !line ||
      line.text !== panel.source ||
      (panel.kind && panel.kind !== line.kind) ||
      (panel.speaker !== undefined && panel.speaker !== line.speaker)
    )
      throw Error(
        `Script line ${panel.line} changed. Review and rebuild the storyboard before production.`,
      );
  }
  const t = animatic(source, board, false);
  if (total(t.clips) > frames)
    throw Error("Frame budget exceeded before synthesis");
  checkpoint(`Storyboard · ${board.length} panels`);
  t.name = source.name + " · Production";
  t.drafts = structuredClone(source.drafts);
  t.cues = [];
  let at = 0;
  for (const [i, c] of t.clips.entries()) {
    signal.throwIfAborted();
    const line = lines[board[i].line - 1];
    if (line.kind !== "Action") {
      const cue = {
        id: id(),
        at,
        text: line.text,
        language: line.language,
        role: line.speaker || "Narrator",
        direction: line.note,
      };
      t.cues.push(cue);
      if (voice) {
        const recording = await voice(cue);
        signal.throwIfAborted();
        c.scene.frames = c.end = Math.max(c.end, recording.length + 6);
        if (total(t.clips) > frames)
          throw Error(`Recording ${i + 1} exceeds frame budget`);
        Object.assign(
          c.scene,
          syncSpeech(recording.data, 0, c.end, c.scene.mood),
        );
        t.tracks!.push({ ...recording.track, cueId: cue.id, at });
      }
    }
    at += c.end;
    checkpoint(`Shot ${i + 1} · ${at}/${frames} frames`);
  }
  const captions = generateCaptions(t);
  if (captions.length) t.captions = { ...standard, lines: captions };
  const flags = inspect(t).flatMap((r) => r.findings);
  const error = flags.find((f) => f.severity === "Error");
  if (error) throw Error(error.message);
  checkpoint(`Technical checks · ${flags.length} review flags`);
  return t;
}
