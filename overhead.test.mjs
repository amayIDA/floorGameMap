import assert from "node:assert/strict";
import { overheadTracker } from "./engine/overhead.mjs";
const w = 230,
  h = 130;
function scene(heads) {
  const data = new Uint8Array(4 * w * h);
  for (let i = 0; i < w * h; i++) {
    const dark = heads.some(
      ([x, y, r]) => Math.hypot((i % w) - x, Math.floor(i / w) - y) < r,
    );
    data.set(dark ? [18, 14, 14, 255] : [9, 65, 58, 255], 4 * i);
  }
  return data;
}
const tracker = overheadTracker();
const frame = (t, ...heads) => tracker.update(scene(heads), w, h, t);
const player = [90, 65, 14];
assert.equal(frame(0), null);
assert.equal(frame(40, player), null);
assert.ok(Math.abs(frame(80, player).x * w - 90) < 4);
assert.ok(frame(120, [96, 65, 14], [185, 54, 24]).x < 0.5);
assert.equal(frame(280).stale, true);
assert.equal(frame(320, player).stale, false);
assert.equal(frame(800), null);
console.log("Overhead tracker passed");

import {
  defaults,
  valid,
  compensate,
  fit,
  targets,
  Session,
} from "./engine/calibration.mjs";
assert.equal(valid({ ...defaults, camera: 170 }), false);
assert.deepEqual(compensate([1, 0], { ...defaults, enabled: false }), [1, 0]);
const base = compensate([1.5, 0.5], defaults);
assert.ok(Math.abs(base[0] - (0.5 + 90 / 260)) < 1e-8);
assert.deepEqual(
  compensate([0.25, 0.75], { ...defaults, x: 25, y: 75 }),
  [0.25, 0.75],
);
assert.equal(fit(targets.map(() => [0.5, 0.5])), null);
assert.equal(fit([...targets.slice(0, 4), [0.2, 0.7]]), null);
const session = new Session();
let result;
for (const [i, [x, y]] of targets.entries()) {
  for (let j = 0; j <= 15; j++)
    result = session.capture(
      [x * 1.1 - 0.03, y * 0.92 + 0.02],
      i * 2000 + j * 100,
    );
}
const adjusted = result([0.63, 0.48]);
assert.ok(
  Math.abs(adjusted[0] - 0.6) < 1e-8 && Math.abs(adjusted[1] - 0.5) < 1e-8,
);
console.log("Height and five-point tests passed");
