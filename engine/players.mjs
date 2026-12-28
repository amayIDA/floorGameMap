// Shoe tracks are already in floor coordinates. Associate them there so
// the grouping distance is independent of camera rotation and perspective.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const stride = 235;
const mean = (list, key) =>
  list.reduce((sum, p) => sum + p[key], 0) / list.length;

export function playerTracker() {
  let groups = [],
    serial = 0;
  return {
    reset() {
      groups = [];
    },
    update(input, t, limit) {
      groups = groups
        .filter((g) => t - g.seen <= (g.ready ? 260 : 130))
        .slice(0, limit);
      const free = new Set(input.filter((p) => !p.source.stale));
      const taken = new Map(groups.map((g) => [g, []]));
      // Preserve previous shoe assignments before considering a new partner.
      const links = [];
      for (const g of groups)
        for (const p of free) {
          const d = distance(g, p);
          const known = g.ids.includes(p.source.id);
          if (d < (known ? stride : stride * 0.76))
            links.push({ g, p, cost: d - (known ? stride : 0) });
        }
      for (const { g, p } of links.sort((a, b) => a.cost - b.cost)) {
        const feet = taken.get(g);
        if (
          !free.has(p) ||
          feet.length === 2 ||
          (feet.length && distance(feet[0], p) > stride)
        )
          continue;
        feet.push(p);
        free.delete(p);
      }
      function start(feet) {
        const x = mean(feet, "x"),
          y = mean(feet, "y");
        if (
          groups.length >= limit ||
          groups.some((g) => distance(g, { x, y }) < stride * 1.1)
        )
          return;
        const g = {
          id: ++serial,
          x,
          y,
          ids: [],
          seen: t,
          first: t,
          frames: 0,
          extra: groups.length > 0,
        };
        groups.push(g);
        taken.set(g, feet);
        for (const p of feet) free.delete(p);
      }
      const pairs = [];
      for (const p of free)
        for (const q of free) {
          const d = distance(p, q);
          if (p.source.id < q.source.id && d < stride) pairs.push({ p, q, d });
        }
      for (const { p, q } of pairs.sort((a, b) => a.d - b.d)) {
        if (free.has(p) && free.has(q)) start([p, q]);
      }
      // One visible shoe can start a game. New opponents need a distinct
      // pair over multiple frames, so isolated reflections cannot join.
      if (!groups.length && free.size) start([free.values().next().value]);
      const visible = [];
      for (const g of groups) {
        const feet = taken.get(g);
        if (feet.length) {
          if (!g.ready && (t - g.seen > 125 || (g.extra && feet.length < 2))) {
            g.first = t;
            g.frames = 0;
          }
          g.frames++;
          const dt = t - g.seen;
          g.seen = t;
          const gain = !g.ready
            ? 1
            : 1 - Math.exp(-dt / (feet.length === 2 ? 50 : 100));
          let x = mean(feet, "x"),
            y = mean(feet, "y");
          // Keep the midpoint steady when one of the two shoes briefly disappears.
          if (feet.length === 2) {
            g.pairTime = t;
            g.offsets = new Map(
              feet.map((p) => [p.source.id, { x: x - p.x, y: y - p.y }]),
            );
          } else {
            const offset = g.offsets?.get(feet[0].source.id);
            if (offset) {
              const weight = Math.max(0, 1 - (t - g.pairTime) / 300);
              x += offset.x * weight;
              y += offset.y * weight;
            }
          }
          g.x += (x - g.x) * gain;
          g.y += (y - g.y) * gain;
          g.ids = [
            ...new Set([...feet.map((p) => p.source.id), ...g.ids]),
          ].slice(0, 2);
          g.source = {
            x: mean(
              feet.map((p) => p.source),
              "x",
            ),
            y: mean(
              feet.map((p) => p.source),
              "y",
            ),
            r: 0.032,
            id: g.id,
          };
          if (
            !g.ready &&
            g.extra &&
            groups.some(
              (other) => other.id < g.id && distance(g, other) < stride * 1.1,
            )
          ) {
            g.seen = -Infinity;
            continue;
          }
          if (g.frames >= 3 && t - g.first >= (g.extra ? 280 : 60))
            g.ready = true;
        }
        if (g.ready && t - g.seen < 160)
          visible.push({ id: g.id, x: g.x, y: g.y, source: g.source, feet });
      }
      return visible;
    },
  };
}
