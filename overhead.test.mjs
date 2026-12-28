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

const multi = overheadTracker();
const four = [
  [34, 32, 13],
  [105, 38, 12],
  [65, 95, 14],
  [183, 74, 13],
];
let stable;
for (let i = 0; i < 30; i++) {
  const image = scene(four.map(([x, y, r]) => [x + i * 0.5, y, r]));
  if (i % 4 === 2) image.fill(0, 230 * 4 * 17, 230 * 4 * 54);
  if (i === 15) image.fill(255);
  const tracks = multi.scan(image, w, h, i * 33, () => true, {
    radius: 13 / w,
  });
  if (i === 1) stable = tracks.map((p) => p.id);
  if (i > 0) {
    assert.equal(tracks.length, 4);
    assert.deepEqual(
      tracks.map((p) => p.id),
      stable,
    );
    assert.ok(tracks.every((p) => !p.stale));
  }
}
assert.equal(multi.scan(scene([]), w, h, 1600).length, 0);
const small = scene([[30, 40, 5]]);
for (let t = 0; t < 160; t += 32)
  assert.equal(
    multi.scan(small, w, h, 1700 + t, () => true, { radius: 14 / w }).length,
    0,
  );
console.log("Four-player tracking with simulated scan bands and flash passed");
const joining = overheadTracker();
const group = (n) => scene(four.slice(0, n));
for (let i = 0; i < 10; i++) {
  const found = joining.scan(group(i < 2 ? 1 : 2), w, h, 33 * i, () => true, {
    flicker: false,
  });
  assert.equal(found.length, i === 0 ? 0 : i < 5 ? 1 : 2);
}

import { shoeTracker, tapeTracker } from "./engine/shoes.mjs";
const sw = 320,
  sh = 180;
function footwear(tape = false) {
  const frame = new Uint8Array(sw * sh * 4);
  for (let i = 0; i < sw * sh; i++) {
    const x = i % sw,
      y = Math.floor(i / sw);
    const shoe = (((x % 40) - 20) / 5) ** 2 + ((y - 80) / 12) ** 2 <= 1;
    const round = Math.hypot(x - 130, y - 140) < 19;
    const marker = tape && shoe && y < 75;
    frame.set(
      marker
        ? [250, 35, 168, 255]
        : shoe || round
          ? [14, 16, 16, 255]
          : [15, 143, 136, 255],
      4 * i,
    );
  }
  return frame;
}
for (const [tracker, tape] of [
  [shoeTracker(), false],
  [tapeTracker(), true],
]) {
  const scan = (t) =>
    tracker.scan(footwear(tape), sw, sh, t, () => true, { limit: 8 });
  scan(0);
  const feet = scan(33);
  assert.equal(feet.length, 8);
  for (let i = 0; i < 8; i++)
    assert.ok(
      feet.some(
        (p) =>
          Math.abs(p.x * sw - (20 + 40 * i)) < 5 &&
          Math.abs(p.y * sh - 80) < 12,
      ),
    );
  assert.equal(
    tracker.scan(new Uint8Array(sw * sh * 4), sw, sh, 400).length,
    0,
  );
}
console.log("Eight independent shoe contacts passed");
