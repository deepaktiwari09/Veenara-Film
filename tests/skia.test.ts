import assert from "node:assert/strict";
import test from "node:test";
import init from "canvaskit-wasm";
import { paint } from "../src/engine/animation";
import { defaults, sizes } from "../src/model";
import { skiaPainter } from "../src/skia";

test("Skia raster draws repeatable frames at every aspect ratio without state carryover", async () => {
  const kit = await init();
  for (const [width, height] of Object.values(sizes)) {
    const w = width / 10,
      h = height / 10;
    const surface = kit.MakeSurface(w, h)!;
    const backend = skiaPainter(kit, surface, w, h);
    function frame(f: number, scene = defaults) {
      paint(backend.painter, w, h, scene, f);
      surface.flush();
      const image = surface.makeImageSnapshot();
      try {
        return image.encodeToBytes()!;
      } finally {
        image.delete();
      }
    }
    try {
      const first = frame(0);
      assert.ok(first.length > 1500);
      assert.notDeepEqual(frame(180), first);
      assert.notDeepEqual(frame(0, { ...defaults, defocus: 5 }), first);
      assert.deepEqual(frame(0), first);
    } finally {
      backend.close();
      surface.dispose();
    }
  }
});
