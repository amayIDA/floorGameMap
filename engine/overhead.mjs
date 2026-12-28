// Score compact dark crowns against their surroundings at several camera scales.
// Work in camera pixels before projecting onto the floor.
export function candidates(data, w, h, inside) {
  const gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) {
    const r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2];
    // Keep the saturated green pitch separate from neutral hair in low light.
    gray[i] = Math.min(255, Math.max(r, g, b) + Math.max(0, g - r - 15) * 2);
  }
  const hits = [];
  for (
    let r = Math.max(3, Math.round(h * 0.022));
    r <= h * 0.36;
    r = Math.ceil(r * 1.22)
  ) {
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
        if (bright < 10) continue;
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

export function overheadTracker() {
  let last, pending;
  return {
    reset() {
      last = pending = null;
    },
    update(data, w, h, t, inside = () => true) {
      const hits = candidates(data, w, h, inside);
      if (last && t - last.t > 420) last = null;
      if (!last) {
        const best = hits[0];
        if (!best) {
          pending = null;
          return null;
        }
        if (
          !pending ||
          Math.hypot(best.x - pending.x, best.y - pending.y) > best.r
        ) {
          pending = best;
          return null;
        }
        last = { ...best, t };
        pending = null;
      } else {
        let best,
          rank = 0;
        for (const hit of hits) {
          const dist = Math.hypot(last.x - hit.x, last.y - hit.y);
          const size = Math.abs(Math.log(hit.r / last.r));
          if (
            size > 0.55 ||
            dist > last.r * 0.8 + Math.min(0.17, (t - last.t) * 0.0016) * h
          )
            continue;
          const quality = hit.score / (1 + (dist / last.r) * 0.48 + size * 0.6);
          if (quality > rank) {
            rank = quality;
            best = hit;
          }
        }
        if (best) {
          // Average nearby responses to remove grid quantization.
          let x = 0,
            y = 0,
            total = 0;
          for (const hit of hits) {
            if (Math.hypot(hit.x - best.x, hit.y - best.y) > best.r * 0.35)
              continue;
            const weight = hit.score ** 5;
            x += hit.x * weight;
            y += hit.y * weight;
            total += weight;
          }
          const dx = x / total - last.x,
            dy = y / total - last.y;
          const dist = Math.hypot(dx, dy);
          const gain =
            1 - Math.exp(-(t - last.t) / (dist > last.r * 0.15 ? 38 : 100));
          if (dist > last.r * 0.035) {
            last.x += dx * gain;
            last.y += dy * gain;
          }
          last.r += (best.r - last.r) * 0.15;
          last.t = t;
        }
      }
      return {
        x: last.x / w,
        y: last.y / h,
        r: last.r / w,
        stale: t - last.t > 110,
      };
    },
  };
}
