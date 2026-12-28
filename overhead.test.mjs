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
