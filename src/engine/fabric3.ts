import { add, sub, mul, len, type V } from "./space";

// Exclude structural neighbours. Both free vertices share the correction;
// the hoist stays pinned even when a fold presses against it.
export function separateFold(points: V[], width: number, thickness: number) {
  for (let i = 0; i < points.length; i++)
    for (let j = 0; j < i; j++) {
      if (
        Math.abs((i % width) - (j % width)) <= 1 &&
        Math.abs(Math.floor(i / width) - Math.floor(j / width)) <= 1
      )
        continue;
      const a = points[i],
        b = points[j];
      if (
        Math.abs(a[0] - b[0]) >= thickness ||
        Math.abs(a[1] - b[1]) >= thickness ||
        Math.abs(a[2] - b[2]) >= thickness
      )
        continue;
      const d = sub(a, b),
        l = len(d);
      if (l >= thickness) continue;
      const shift = l ? mul(d, (thickness - l) / l) : ([0, 0, thickness] as V);
      if (i % width) points[i] = add(a, mul(shift, j % width ? 0.5 : 1));
      if (j % width) points[j] = sub(b, mul(shift, i % width ? 0.5 : 1));
    }
}
export function banner(f: number, wind: V, phase: number) {
  const mesh: V[] = Array.from({ length: 24 }, (_, i) => [
    (i % 6) * 0.23,
    -Math.floor(i / 6) * 0.23,
    0,
  ]);
  const old = mesh.slice();
  function link(i: number, j: number, rest: number) {
    const d = sub(mesh[i], mesh[j]),
      l = len(d);
    const adjust = mul(d, (l - rest) / Math.max(l, 0.0001));
    if (i % 6) mesh[i] = sub(mesh[i], mul(adjust, j % 6 ? 0.5 : 1));
    if (j % 6) mesh[j] = add(mesh[j], mul(adjust, i % 6 ? 0.5 : 1));
  }
  for (let t = f - 12; t <= f; t++) {
    for (let i = 0; i < 24; i++)
      if (i % 6) {
        const p = mesh[i];
        const gust = Math.sin(t * 0.36 + phase - (i % 6) * 0.92);
        mesh[i] = add(
          add(p, mul(sub(p, old[i]), 0.85)),
          add(mul(wind, 0.009), [0.015, -0.008, 0.042 * gust]),
        );
        old[i] = p;
      }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < 24; i++) {
        if (i % 6) link(i, i - 1, 0.23);
        if (i >= 6) link(i, i - 6, 0.23);
        if (i >= 6 && i % 6) link(i, i - 7, 0.32527);
      }
      separateFold(mesh, 6, 0.13);
    }
  }
  return mesh;
}
