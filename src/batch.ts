import { total, type Project } from "./model";
import { generate } from "./generate";
import { variations } from "./takes";
import { launchEpisode } from "./series";
export type Job =
  | { kind: "Clip"; prompt: string }
  | { kind: "Episode"; season: number; episode: number }
  | { kind: "Variations"; index: number };
export function runJob(p: Project, ti: number, job: Job) {
  const t = p.timelines[ti];
  if (job.kind === "Variations") {
    const c = t.clips[job.index];
    if (!c || c.media) throw Error("Select a generated shot");
    const takes = c.takes ?? [];
    c.takes = [
      ...takes,
      ...variations(c, undefined, p.locks ?? [], Math.floor(takes.length / 3)),
    ];
    return `3 takes · ${c.scene.title}`;
  }
  if (p.locks?.includes("Sequence")) throw Error("Sequence is locked");
  if (job.kind === "Episode") {
    const series = p.planning?.seriesPlan;
    if (!series?.seasons[job.season]?.episodes[job.episode])
      throw Error("Episode missing");
    launchEpisode(p, t, series, job.season, job.episode);
    return `Timeline · ${p.timelines.at(-1)!.name}`;
  }
  if (!job.prompt.trim()) throw Error("Empty prompt");
  const { shot } = generate(job.prompt, t, p.assets);
  if (total(t.clips) + shot.end > 18000)
    throw Error("Timeline exceeds ten minutes");
  t.clips.push(shot);
  return `${shot.end} frames · ${shot.scene.title}`;
}
