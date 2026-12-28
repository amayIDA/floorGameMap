import { motionTracker } from "./overhead.mjs";

// Classify the LED floor separately so a dark shirt or hair against skin
// cannot pass the test for a shoe protruding onto the pitch.
function classify(data, w, h, reference) {
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) {
    const r = data[4 * i],
      g = data[4 * i + 1],
      b = data[4 * i + 2];
    if (reference?.length === data.length) {
      const j = i * 4;
      // Compare against the same floor pixel, including seams and dim edges.
      if (
        reference[j + 1] < reference[j] + 25 ||
        reference[j + 2] < reference[j] + 18 ||
        reference[j + 1] < 65
      ) {
        mask[i] = 0;
        continue;
      }
      const greenDrop = reference[j + 1] - g,
        redGain = r - reference[j];
      if (
        (greenDrop < 30 && redGain < 35) ||
        (greenDrop + redGain < 40 && greenDrop < 60)
      ) {
        mask[i] = 2;
        continue;
      }
    }
    if (r > 48 && r < 195 && r > g - 20 && r - b > 13 && g > b + 4) mask[i] = 3;
    else if (g > r + 17 && b > r + 9 && g > 42) mask[i] = 2;
    else if (Math.max(r, g, b) < 99) mask[i] = 1;
  }
  return mask;
}

// Sample along a shoe from the toe toward the ankle. Require visible
// floor beyond the toe and along both sides. No body keypoints are used.
function templates(w) {
  const result = [];
  for (const scale of [0.012, 0.017, 0.023]) {
    const r = w * scale;
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        dx = Math.cos(a) * r,
        dy = Math.sin(a) * r;
      const offset = (u, v) =>
        Math.round(dx * u - dy * v) + w * Math.round(dy * u + dx * v);
      result.push({
        r,
        dx,
        dy,
        front: [offset(-1.45, 0), offset(-1.5, -0.65), offset(-1.5, 0.65)],
        center: [0, 0.75, 1.5, 2.25].flatMap((u) =>
          [-0.48, 0, 0.48].map((v) => offset(u, v)),
        ),
        left: [0, 0.75, 1.5, 2.25].map((u) => offset(u, -1.6)),
        right: [0, 0.75, 1.5, 2.25].map((u) => offset(u, 1.6)),
      });
    }
  }
  return result;
}
function count(mask, i, offsets, v) {
  let n = 0;
  for (const offset of offsets) if (mask[i + offset] === v) n++;
  return n;
}
function shoes(mask, w, h, inside, patterns) {
  const hits = [];
  for (let y = 2; y < h - 2; y += 2)
    for (let x = 2; x < w - 2; x += 2) {
      const i = y * w + x;
      if (mask[i] !== 1) continue;
      const reach = Math.round(w * 0.024);
      if (
        mask[i - reach] !== 2 &&
        mask[i + reach] !== 2 &&
        mask[i - reach * w] !== 2 &&
        mask[i + reach * w] !== 2
      )
        continue;
      for (const p of patterns) {
        const { dx, dy, r } = p;
        if (
          x < r * 1.7 ||
          x >= w - r * 1.7 ||
          y < r * 1.7 ||
          y >= h - r * 1.7 ||
          x + dx * 2.25 < r * 1.7 ||
          x + dx * 2.25 >= w - r * 1.7 ||
          y + dy * 2.25 < r * 1.7 ||
          y + dy * 2.25 >= h - r * 1.7
        )
          continue;
        if (mask[i + p.front[0]] !== 2 || count(mask, i, p.front, 2) < 2)
          continue;
        const center = count(mask, i, p.center, 1);
        if (center < 11) continue;
        const left = count(mask, i, p.left, 2),
          right = count(mask, i, p.right, 2);
        if (left < 2 || right < 2 || left + right < 6) continue;
        const cx = x + dx * 0.75,
          cy = y + dy * 0.75;
        if (inside({ x: cx / w, y: cy / h }))
          hits.push({
            x: cx,
            y: cy,
            r: r * 1.65,
            score: (center + left + right) / 20,
          });
      }
    }
  const best = [];
  for (const hit of hits.sort((a, b) => b.score - a.score || b.r - a.r)) {
    if (
      best.some(
        (q) =>
          Math.hypot(hit.x - q.x, hit.y - q.y) < 2.1 * Math.max(hit.r, q.r),
      )
    )
      continue;
    best.push(hit);
    if (best.length >= 16) break;
  }
  return best;
}
export function shoeTracker() {
  let width, patterns, reference;
  const tracker = motionTracker(
    (data, w, h) => classify(data, w, h, reference),
    (mask, w, h, inside) => {
      if (width !== w) {
        width = w;
        patterns = templates(w);
      }
      // Warm-colored toe patches can be much brighter than dark trousers.
      const toes = patches(
        mask.map((v) => Number(v === 3)),
        w,
        h,
        inside,
        true,
      ).filter(({ x, y }) => {
        // A toe needs some visible floor around it. Ignore isolated
        // warm highlights inside a shirt or other large silhouette.
        let floor = 0;
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const u = Math.round(x + Math.cos(a) * w * 0.028),
            v = Math.round(y + Math.sin(a) * w * 0.028);
          if (u >= 0 && u < w && v >= 0 && v < h && mask[v * w + u] === 2)
            floor++;
        }
        return floor >= 5;
      });
      return [
        ...toes,
        ...shoes(mask, w, h, inside, patterns).filter(
          (p) =>
            !toes.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < w * 0.065),
        ),
      ];
    },
    true,
  );
  tracker.setFloor = (data) => {
    reference = data;
    tracker.reset();
  };
  return tracker;
}

// High-contrast toe markers for mixed shoe colors. Find each connected
// patch independently, without using the head or a pose model.
function pink(data, w, h) {
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) {
    const r = data[4 * i],
      g = data[4 * i + 1],
      b = data[4 * i + 2];
    mask[i] = r > 115 && r - g > 55 && b - g > 25 && b > r * 0.38 ? 1 : 0;
  }
  return mask;
}
function patches(mask, w, h, inside, shoe = false) {
  const seen = mask.slice(),
    queue = new Int32Array(mask.length),
    hits = [];
  for (let i = 0; i < seen.length; i++) {
    if (!seen[i]) continue;
    let size = 1,
      sx = 0,
      sy = 0;
    queue[0] = i;
    seen[i] = 0;
    for (let j = 0; j < size; j++) {
      const pos = queue[j],
        x = pos % w,
        y = Math.floor(pos / w);
      sx += x;
      sy += y;
      for (const k of [
        pos - w,
        pos + w,
        x > 0 ? pos - 1 : -1,
        x < w - 1 ? pos + 1 : -1,
      ]) {
        if (seen[k]) {
          queue[size++] = k;
          seen[k] = 0;
        }
      }
    }
    if (
      size < Math.max(5, w * w * (shoe ? 0.00014 : 0.00008)) ||
      size > w * w * (shoe ? 0.003 : 0.005)
    )
      continue;
    const x = sx / size,
      y = sy / size;
    if (shoe) {
      let spread = 0;
      for (let j = 0; j < size; j++)
        spread +=
          ((queue[j] % w) - x) ** 2 + (Math.floor(queue[j] / w) - y) ** 2;
      if (spread / size > size * 0.55) continue;
    }
    if (inside({ x: x / w, y: y / h }))
      hits.push({ x, y, r: w * 0.022, score: Math.min(1, size / 50) });
  }
  return hits.sort((a, b) => b.score - a.score);
}
export function tapeTracker() {
  return motionTracker(pink, patches, true);
}
