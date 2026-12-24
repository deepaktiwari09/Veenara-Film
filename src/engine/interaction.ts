import type { Scene } from "./scene";
export function usesBothHands(s: Scene) {
  return (
    !!s.partner &&
    (s.interaction === "High five" ||
      (s.prop !== "None" &&
        (s.interaction === "Pass" || s.interaction === "Catch")))
  );
}

// Choreograph in actor coordinates so a camera move or body transform
// carries both performers and their contact point together.
export function contact(s: Scene, f: number, wristX: number, wristY: number) {
  const mode = s.interaction ?? "Off";
  if (
    (!s.partner || !s.puppet || s.castMode === "Off screen") &&
    (mode === "Off" || (mode !== "High five" && s.prop === "None"))
  )
    return null;
  const distance = s.separation ?? (s.partner ? 220 : 260),
    duration = s.duration ?? 24;
  const phase = (f - (s.cue ?? 0)) / duration;
  const t = Math.max(0, Math.min(1, phase)),
    u = t * t * (3 - 2 * t);
  const after = Math.min(1, Math.max(0, phase - 1));
  const reach =
    mode === "High five" ? u * (1 - after * after * (3 - 2 * after)) : u;
  const mix = (a: number, b: number) => a + (b - a) * reach;
  const px = mix(wristX, mode === "High five" ? distance / 2 : distance * 0.36);
  const hand = mix(wristY, mode === "High five" ? -38 : 60);
  const partnerX = mix(
    83,
    mode === "High five" ? distance / 2 : distance * 0.36,
  );
  const partnerY = mix(126, mode === "High five" ? -38 : 60);
  const originX = px,
    originY = hand - 42;
  const endX = distance - partnerX,
    endY = partnerY - 42;
  const strike = mode === "Strike",
    catching = mode === "Catch";
  const weight = catching ? 1 - u : u;
  const targetX = distance - 52,
    targetY = 42;
  const propX =
    mode === "High five"
      ? originX
      : originX + ((strike ? targetX - 62 : endX) - originX) * weight;
  const propY =
    mode === "High five"
      ? originY
      : originY +
        ((strike ? targetY : endY) - originY) * weight -
        72 * 4 * u * (1 - u);
  return {
    reach,
    px,
    hand,
    partnerX,
    partnerY,
    propX,
    propY,
    distance,
    strike,
    after,
    targetX: targetX + after * 114,
    targetY: targetY - 66 * Math.sin(after * Math.PI),
    flash:
      phase >= 1 && phase < 1 + 6 / duration
        ? 1 - ((phase - 1) * duration) / 6
        : 0,
  };
}
