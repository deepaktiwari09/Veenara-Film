import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/model";
import { effectLayer } from "../src/engine/effects";
import { effects, type Scene } from "../src/engine/scene";
import { pose } from "../src/engine/stage";
import type { Painter } from "../src/engine/animation";
function trace(effect: Scene["effect"], f: number, seed = 7) {
  const commands: unknown[][] = [];
  const c = new Proxy({} as Painter, {
    get:
      (_, k) =>
      (...args: unknown[]) =>
        commands.push([k, ...args]),
  });
  const s = { ...defaults, effect, seed, effectFrame: 10, effectLength: 30 };
  effectLayer(c, s, f, pose(s, f, 600, 600));
  return commands;
}
test("All effect families respect the source interval and reproduce seeded geometry after seeking", () => {
  for (const mode of effects.effect.unwrap().options.slice(1)) {
    assert.deepEqual(trace(mode, 9), []);
    const a = trace(mode, 16);
    assert.notDeepEqual(a, trace(mode, 24));
    assert.notDeepEqual(a, trace(mode, 16, 11));
    assert.deepEqual(trace(mode, 40), []);
    assert.deepEqual(a, trace(mode, 16));
  }
});
