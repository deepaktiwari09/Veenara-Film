import { z } from "zod";
import { drawing, worldNode, worldSchema } from "./engine/scene";

// The model describes reusable local geometry. Only Studio assigns persistent IDs.
const library = z
  .array(
    z.strictObject({ name: z.string().trim().min(1).max(80), art: drawing }),
  )
  .max(64);
const placement = worldNode
  .pick({
    name: true,
    x: true,
    y: true,
    depth: true,
    scale: true,
    angle: true,
    driftX: true,
    driftY: true,
    spin: true,
  })
  .partial()
  .required({ name: true });
const placements = z.array(placement).min(1).max(64);
export const directionRules = `Direct for silent viewing. The latest brief and approved artwork, script, timing, voice and locks win. Design the world and the reveal FIRST, then block cast and story objects, then choose motivated shots. No default presenter, orb or stock room as a substitute. Plan a visible goal, escalation, reversal and payoff. Separate distant anchor, action plane and foreground; use shaded shapes with dark contours, three tones and motivated highlights. Design distinct cast silhouettes, wardrobe and palettes by role; reuse identities. Let narration continue over castMode "Off screen" inserts. Show anticipation, contact, reaction and recovery. Lead head turns with gaze, use 3–4 second blinks, keep hands, eyes and captions clear. Establish geography wide, track the action, hold reactions, reveal detail with a smooth motivated move, bridge connected beats with a shared anchor. Avoid arbitrary shake, repeated talking heads or cycling presets. Match each visual to its spoken cue. Plan sound around visible movement; do not claim audio, sync, render or review that hasn't happened.
For ANY subject draw original props and sets. Picture coordinates centered at 0,0, positive Y down, 960x540 landscape or 410x729 portrait at zoom 1. Define top-level drawings:[{name,art}] once per reusable asset. art is a back-to-front array of shape arrays ["kind","#rrggbb",...numbers]. box x y width height (top left); oval cx cy rx ry; ring cx cy radius stroke; line x1 y1 x2 y2 width; poly x1 y1 x2 y2 x3 y3 ...; halo cx cy radius. Positive sizes. 1–64 shapes per drawing. Use layers:[{name,x,y,depth,scale,angle,driftX,driftY,spin}] to place named drawings in a shot. All except name optional; depth -10..0 behind actor, 1..10 in front, scale 0.1..4, angle degrees -180..180. driftX/Y and spin are eased total offsets over the shot. Animate separate parts independently. backdrop "Custom" shows only sky color and layers; "Standard" retains built-in scenery. castMode "Off screen" hides actor and hand prop. Avoid empty frames.`;

export function artDirector(input: unknown) {
  const assets = library.parse(input ?? []);
  const byName = new Map(assets.map((a) => [a.name, a.art]));
  if (byName.size !== assets.length) throw Error("Use unique drawing names.");
  return (value: unknown) => {
    if (!value || typeof value !== "object" || !("layers" in value))
      return value;
    const { layers, ...scene } = value;
    const world = worldSchema.parse(
      placements.parse(layers).map((layer) => {
        const art = byName.get(layer.name);
        if (!art) throw Error(`Missing drawing: ${layer.name}`);
        return {
          id: crypto.randomUUID(),
          parent: null,
          kind: "Artwork",
          art,
          color: art[0][1],
          hidden: false,
          x: 0,
          y: 0,
          depth: 0,
          angle: 0,
          scale: 1,
          ...layer,
        };
      }),
    );
    return { backdrop: "Custom", ...scene, world };
  };
}

export function directReply(value: unknown) {
  if (!value || typeof value !== "object" || !("drawings" in value))
    return value;
  const { drawings, ...reply } = value as Record<string, unknown>;
  const direct = artDirector(drawings);
  if (reply.patch) reply.patch = direct(reply.patch);
  if (Array.isArray(reply.shots)) reply.shots = reply.shots.map(direct);
  if (Array.isArray(reply.assets))
    reply.assets = reply.assets.map((asset) =>
      asset?.look ? { ...asset, look: direct(asset.look) } : asset,
    );
  if (Array.isArray(reply.tools))
    reply.tools = reply.tools.map((tool) =>
      tool?.tool === "clip.revise"
        ? { ...tool, changes: direct(tool.changes) }
        : tool?.tool === "clip.append"
          ? { ...tool, scene: direct(tool.scene) }
          : tool,
    );
  return reply;
}
