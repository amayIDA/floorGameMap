// Score compact dark crowns against their surroundings at several camera scales.
// Work in camera pixels before projecting onto the floor.
function brightness(data, w, h) {
  const gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) {
    const r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2];
    // Keep the saturated green pitch separate from neutral hair in low light.
    gray[i] = Math.min(
      255,
      Math.max(r, g, b) + Math.max(0, Math.min(g, b) - r - 10) * 3,
    );
  }
  return gray;
}
function candidates(gray, w, h, inside, minRadius) {
  const hits = [];
  for (let r = minRadius; r <= h * 0.36; r = Math.ceil(r * 1.22)) {
    const stride = Math.max(2, Math.round(r * 0.22));
    const disk = [],
      ring = [];
    for (const [scale, n] of [
      [0.36, 8],
      [0.72, 16],
      [1.32, 24],
    ]) {
      for (let k = 0; k < n; k++) {
        const a = (k * 2 * Math.PI) / n;
        const dx = Math.round(Math.cos(a) * scale * r),
          dy = Math.round(Math.sin(a) * scale * r);
        if (scale < 1) disk.push(dy * w + dx);
        else ring.push([dx, dy]);
      }
    }
    const m = Math.ceil(r * 0.74);
    for (let y = m; y < h - m; y += stride)
      for (let x = m; x < w - m; x += stride) {
        let i = y * w + x;
        if (gray[i] > 105) continue;
        let sum = 0,
          dark = 0;
        for (const d of disk) {
          sum += gray[i + d];
          if (gray[i + d] < 105) dark++;
        }
        const mean = sum / 24;
        if (mean > 84 || dark < 19) continue;
        let contrast = 0,
          bright = 0;
        for (const [dx, dy] of ring) {
          if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
          const delta = gray[i + dx + dy * w] - mean;
          if (delta > 35) bright++;
          contrast += Math.min(1, Math.max(0, delta / 100));
        }
        if (bright < 12) continue;
        const score =
          (contrast / 24) *
          (0.6 + (0.4 * dark) / 24) *
          (1 - mean / 230) *
          Math.sqrt(r / h);
        if (score > 0.064 && inside({ x: x / w, y: y / h }))
          hits.push({ x, y, r, score });
      }
  }
  return hits.sort((a, b) => b.score - a.score);
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Suppress overlapping responses before assigning a candidate to a player.
function peaks(hits) {
  const selected = [];
  for (const hit of hits) {
    if (selected.some((p) => distance(p, hit) < 1.55 * Math.max(hit.r, p.r)))
      continue;
    const near = hits.filter((p) => distance(hit, p) <= hit.r * 0.37);
    let x = 0,
      y = 0,
      total = 0;
    for (const p of near) {
      const weight = p.score ** 5;
      x += p.x * weight;
      y += p.y * weight;
      total += weight;
    }
    selected.push({ ...hit, x: x / total, y: y / total });
    if (selected.length >= 12) break;
  }
  return selected;
}

export function overheadTracker() {
  return motionTracker(brightness, (gray, w, h, inside, radius) => {
    const min = Math.max(4, Math.round(w * (radius ? radius * 0.76 : 0.03)));
    return peaks(
      candidates(gray, w, h, inside, min).filter(
        (p) => !radius || p.r < w * radius * 1.65,
      ),
    );
  });
}

export function motionTracker(preprocess, detect, shoes = false) {
  let tracks = [],
    previous,
    older,
    frameTime = -Infinity,
    serial = 0;
  function scan(
    data,
    w,
    h,
    t,
    inside = () => true,
    { limit = 4, flicker = true, radius = 0 } = {},
  ) {
    const current = preprocess(data, w, h);
    let gray = current;
    // Median over three frames removes a one-frame rolling dark stripe or flash.
    if (
      flicker &&
      older?.length === current.length &&
      previous?.length === current.length &&
      t - frameTime < 100
    ) {
      gray = new Uint8Array(current.length);
      for (let i = 0; i < gray.length; i++) {
        const a = older[i],
          b = previous[i],
          c = current[i];
        gray[i] = a + b + c - Math.min(a, b, c) - Math.max(a, b, c);
      }
    }
    older = t - frameTime < 100 ? previous : null;
    previous = current;
    frameTime = t;
    const hits = detect(gray, w, h, inside, radius);
    tracks = tracks.filter((p) => t - p.t <= (shoes ? 180 : 420));
    const pairs = [];
    for (const p of tracks)
      for (const hit of hits) {
        const dt = Math.min(t - p.t, 100);
        const d = Math.hypot(p.x + p.vx * dt - hit.x, p.y + p.vy * dt - hit.y);
        const size = Math.abs(Math.log(hit.r / p.r));
        if (size > 0.52 || d > p.r * 0.85 + Math.min(h * 0.14, dt * h * 0.0014))
          continue;
        pairs.push({
          p,
          hit,
          cost:
            d / p.r + size - 0.5 * hit.score + (p.count < p.required ? 0.4 : 0),
        });
      }
    const used = new Set(),
      matched = new Set();
    for (const { p, hit } of pairs.sort((a, b) => a.cost - b.cost)) {
      if (used.has(hit) || matched.has(p)) continue;
      used.add(hit);
      matched.add(p);
      const dt = Math.max(1, t - p.t);
      const dx = hit.x - p.x,
        dy = hit.y - p.y;
      const moving = Math.hypot(dx, dy) > p.r * 0.12;
      const gain = 1 - Math.exp(-dt / (moving ? 24 : 85));
      p.vx = 0.45 * p.vx + (0.55 * dx * gain) / dt;
      p.vy = 0.45 * p.vy + (0.55 * dy * gain) / dt;
      if (Math.hypot(dx, dy) > p.r * 0.035) {
        p.x += dx * gain;
        p.y += dy * gain;
      }
      p.r += (hit.r - p.r) * 0.2;
      p.t = t;
      p.count++;
    }
    tracks = tracks.filter((p) => p.count >= p.required || matched.has(p));
    // A transient arm or shoe near an existing player must not become a player.
    const required =
      !shoes && tracks.some((p) => p.count >= p.required) ? 4 : 2;
    for (const hit of hits) {
      if (tracks.length >= limit) break;
      if (
        used.has(hit) ||
        tracks.some((p) => distance(p, hit) < 1.6 * Math.max(p.r, hit.r))
      )
        continue;
      tracks.push({
        ...hit,
        id: ++serial,
        vx: 0,
        vy: 0,
        t,
        count: 1,
        required,
      });
    }
    return tracks
      .filter((p) => p.count >= p.required)
      .map((p) => ({
        id: p.id,
        x: p.x / w,
        y: p.y / h,
        r: p.r / w,
        stale: t - p.t > (shoes ? 0 : 110),
      }));
  }
  return {
    reset() {
      tracks = [];
      previous = older = null;
      frameTime = -Infinity;
    },
    scan,
    update(data, w, h, t, inside) {
      return scan(data, w, h, t, inside, { limit: 1 })[0] ?? null;
    },
  };
}
