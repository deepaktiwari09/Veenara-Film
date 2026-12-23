import test from "node:test";
import assert from "node:assert/strict";
import { delivery, presets } from "../src/delivery";
test("Delivery accepts shipped profiles and rejects ambiguous or out-of-range encoder settings", () => {
  for (const p of Object.values(presets))
    assert.deepEqual(delivery.parse(p), p);
  for (const patch of [
    { codec: "mpeg" },
    { video: 249 },
    { audio: 321 },
    { audio: 99.5 },
    { args: "-y" },
  ])
    assert.throws(() => delivery.parse({ ...presets["Web HD"], ...patch }));
});
