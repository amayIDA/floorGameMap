export const defaults = {
  camera: 260,
  player: 170,
  x: 50,
  y: 50,
  enabled: true,
};
export function valid(s) {
  return (
    [s.camera, s.player, s.x, s.y].every(Number.isFinite) &&
    s.player > 0 &&
    s.camera > s.player &&
    typeof s.enabled === "boolean"
  );
}
export function compensate([x, y], s) {
  const ratio = s.enabled ? s.player / s.camera : 0;
  return [x + (s.x / 100 - x) * ratio, y + (s.y / 100 - y) * ratio];
}
// Inset targets keep the player's head within the narrower view at head height.
export const targets = [
  [0.36, 0.36],
  [0.64, 0.36],
  [0.64, 0.64],
  [0.36, 0.64],
  [0.5, 0.5],
];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mean = (points) =>
  points.reduce(
    ([x, y], [u, v]) => [x + u / points.length, y + v / points.length],
    [0, 0],
  );
// Least-squares affine residual after the floor homography and height correction.
export function fit(points) {
  if (points.length !== 5) return null;
  const [cx, cy] = mean(points);
  let xx = 0,
    xy = 0,
    yy = 0,
    xu = 0,
    yu = 0,
    xv = 0,
    yv = 0;
  points.forEach(([px, py], i) => {
    const x = px - cx,
      y = py - cy,
      u = targets[i][0] - 0.5,
      v = targets[i][1] - 0.5;
    xx += x * x;
    xy += x * y;
    yy += y * y;
    xu += x * u;
    yu += y * u;
    xv += x * v;
    yv += y * v;
  });
  const det = xx * yy - xy * xy;
  if (!(det > 1e-6)) return null;
  const a = (yy * xu - xy * yu) / det,
    b = (xx * yu - xy * xu) / det,
    c = (yy * xv - xy * yv) / det,
    d = (xx * yv - xy * xv) / det;
  const map = ([x, y]) => [
    0.5 + a * (x - cx) + b * (y - cy),
    0.5 + c * (x - cx) + d * (y - cy),
  ];
  if (
    !(a > 0 && d > 0 && a * d > b * c) ||
    points.some((p, i) => distance(map(p), targets[i]) > 0.045)
  )
    return null;
  return map;
}
export class Session {
  points = [];
  samples = [];
  progress = 0;
  radii = [];
  capture(p, t, radius) {
    const prev = this.points.at(-1);
    const start = this.samples[0];
    if (
      !p ||
      p.some((n) => !Number.isFinite(n)) ||
      (!prev && (p[0] > 0.47 || p[1] > 0.47)) ||
      (prev && distance(prev, p) < 0.085) ||
      (start &&
        (distance(p, start.p) > 0.035 || t - this.samples.at(-1).t > 250))
    ) {
      this.samples = [];
      this.progress = 0;
      return;
    }
    this.samples.push({ p, t, radius });
    this.progress = Math.min(1, (t - this.samples[0].t) / 1500);
    if (this.progress < 1) return;
    this.points.push(mean(this.samples.map((s) => s.p)));
    this.radii.push(
      this.samples.reduce((sum, s) => sum + s.radius, 0) / this.samples.length,
    );
    this.samples = [];
    this.progress = 0;
    if (this.points.length === 5) return fit(this.points);
  }
}
export function renderSession(c, h, session, source, ready) {
  const i = session.points.length,
    [x, y] = targets[i];
  c.save();
  c.fillStyle = "#0c4037";
  c.fillRect(0, 0, 1100, h);
  c.textAlign = "center";
  c.fillStyle = "white";
  c.font = "bold 23px Arial";
  c.fillText(
    "Stand on target " + (i + 1) + " of 5 and hold still",
    550,
    h * 0.13,
  );
  c.font = "17px Arial";
  const recording =
    ready && source && !source.stale && session.samples.length > 0;
  const status = !ready
    ? "Waiting for camera"
    : !source
      ? "Searching for your head"
      : source.stale
        ? "Tracking lost · Capture paused"
        : recording
          ? "Hold still · Capturing " + Math.floor(session.progress * 100) + "%"
          : "Head detected · Move to target " + (i + 1);
  c.fillStyle = recording ? "#c0fa60" : "#ffce89";
  c.fillText(status, 550, h * 0.13 + 29);
  c.fillStyle = "white";
  c.fillText("V  Camera preview    ·    Esc  Cancel", 550, h * 0.91);
  c.translate(x * 1100, y * h);
  c.beginPath();
  c.arc(0, 0, 36, 0, 2 * Math.PI);
  c.fillStyle = "#c0fa60";
  c.fill();
  c.strokeStyle = "white";
  c.lineWidth = 7;
  c.beginPath();
  c.arc(0, 0, 46, -Math.PI / 2, session.progress * 2 * Math.PI - Math.PI / 2);
  c.stroke();
  c.fillStyle = "#103329";
  c.font = "bold 32px Arial";
  c.fillText(String(i + 1), 0, 11);
  c.restore();
}
