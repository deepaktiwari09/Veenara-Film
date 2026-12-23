import { z } from "zod";
import {
  groups,
  clip,
  defaults,
  schema,
  type Project,
  type Timeline,
} from "./model";
const episode = z.strictObject({
  title: z.string().max(80),
  premise: z.string().max(4000),
  consequence: z.string().max(4000),
  cast: z.array(z.string().min(1).max(48)).max(40),
  timeline: z.int().nonnegative().optional(),
});
const season = z.strictObject({
  name: z.string().max(100),
  arc: z.string().max(4000),
  episodes: z.array(episode).max(100),
});
export const seriesSchema = z.strictObject({
  universe: z.string().max(8000),
  seasons: z.array(season).max(50),
});
export type Series = z.infer<typeof seriesSchema>;
export function episodeBrief(
  series: Series,
  seasonIndex: number,
  episodeIndex: number,
) {
  const s = series.seasons[seasonIndex],
    e = s.episodes[episodeIndex];
  const previous =
    s.episodes[episodeIndex - 1] ??
    series.seasons[seasonIndex - 1]?.episodes.at(-1);
  return {
    universe: series.universe,
    season: s.name,
    arc: s.arc,
    previous: previous?.consequence,
    episode: e.title,
    premise: e.premise,
    cast: e.cast,
    consequence: e.consequence,
  };
}
export function linkedBrief(series: Series | undefined, timeline: number) {
  if (!series) return;
  for (const [i, s] of series.seasons.entries()) {
    const j = s.episodes.findIndex((e) => e.timeline === timeline);
    if (j >= 0) return episodeBrief(series, i, j);
  }
  return { universe: series.universe };
}
export function launchEpisode(
  p: Project,
  t: Timeline,
  series: Series,
  i: number,
  j: number,
) {
  if (p.locks?.some((k) => k === "Bible" || k === "Sequence"))
    throw Error("Series or sequence locked");
  const next = seriesSchema.parse(series),
    episode = next.seasons[i].episodes[j];
  if (episode.timeline !== undefined || !episode.title.trim())
    throw Error("Choose a named unlinked episode");
  const roster = episode.cast.length ? episode.cast : [defaults.actor];
  const clips = roster.map((actor) => {
    const template =
      p.assets.find(
        (a) => !a.archived && a.kind === "Character" && a.scene.actor === actor,
      )?.scene ??
      p.timelines
        .flatMap((t) => t.clips)
        .find((c) => !c.media && c.scene.actor === actor)?.scene;
    const appearance = template
      ? Object.fromEntries(groups.Character.map((k) => [k, template[k]]))
      : {};
    return clip(
      schema.parse({
        ...defaults,
        ...appearance,
        actor,
        title: episode.title,
        prompt: episode.premise,
        script: "",
      }),
    );
  });
  episode.timeline = p.timelines.length;
  p.timelines.push({ name: episode.title, ratio: t.ratio, script: "", clips });
  p.planning = { ideas: [], ...p.planning, seriesPlan: next };
}
