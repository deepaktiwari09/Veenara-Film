export function measure(data: Uint8ClampedArray) {
  let sum = 0,
    sq = 0,
    black = 0,
    white = 0,
    transparent = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += y;
    sq += y * y;
    if (y < 4) black++;
    if (y > 251) white++;
    if (data[i + 3] < 250) transparent++;
  }
  return {
    luma: sum / n,
    contrast: Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)),
    black: black / n,
    white: white / n,
    transparent: transparent / n,
  };
}
export function flash(a: number, b: number, c: number) {
  return Math.abs(b - a) > 40 && Math.abs(c - b) > 40 && Math.abs(c - a) < 14;
}

// Pixels contributed by a single subject, after foreground occlusion and blur.
export function contribution(
  full: Uint8ClampedArray,
  without: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
  r: number,
) {
  let count = 0,
    visible = 0,
    energy = 0;
  for (
    let row = Math.max(0, Math.floor(y - r));
    row < Math.min(h, y + r);
    row++
  )
    for (
      let col = Math.max(0, Math.floor(x - r));
      col < Math.min(w, x + r);
      col++
    ) {
      const i = 4 * (row * w + col);
      const delta = Math.max(
        Math.abs(full[i] - without[i]),
        Math.abs(full[i + 1] - without[i + 1]),
        Math.abs(full[i + 2] - without[i + 2]),
      );
      count++;
      if (delta >= 16) visible++;
      energy += delta;
    }
  return {
    visible,
    contrast: energy / Math.max(1, count),
    coverage: visible / Math.max(1, count),
  };
}
