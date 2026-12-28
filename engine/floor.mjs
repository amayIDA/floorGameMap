// A timed sequence lets us associate camera points with known display
// coordinates even if the camera is rotated or mirrored.
const targets = [
  [0.22, 0.38],
  [0.78, 0.38],
  [0.78, 0.78],
  [0.22, 0.78],
  [0.5, 0.5],
];
function locate(frame, background, w, h) {
  let sx = 0,
    sy = 0,
    n = 0;
  for (let i = 0; i < w * h; i++) {
    const j = i * 4;
    const strength =
      frame[j] - frame[j + 1] - (background[j] - background[j + 1]);
    if (strength < 75 || frame[j] < 100 || frame[j + 2] < 70) continue;
    sx += i % w;
    sy += Math.floor(i / w);
    n++;
  }
  if (n < 0.00055 * w * h || n > 0.04 * w * h) return null;
  return [sx / n / w, sy / n / h];
}
export function align(points, projection) {
  const base = projection(points.slice(0, 4));
  if (!base) return;
  const map = (p) => {
    const [u, v] = base(p);
    return [0.22 + 0.56 * u, 0.38 + 0.4 * v];
  };
  const [x, y] = map({ x: points[4][0], y: points[4][1] });
  if (!(Math.hypot(x - 0.5, y - 0.5) < 0.035)) return;
  return map;
}
export class FloorSetup {
  stage = -1;
  reads = [];
  points = [];
  start = null;
  last = -1;
  draw(c, h, pitch) {
    if (this.stage === 5) {
      c.drawImage(pitch, 0, 0, 1100, h);
      return;
    }
    c.fillStyle = "#073d39";
    c.fillRect(0, 0, 1100, h);
    c.textAlign = "center";
    c.font = "bold 20px Arial";
    c.fillStyle = "#a1efdf";
    c.fillText(
      this.stage < 0
        ? "Keep the floor clear   ·   Starting camera alignment"
        : "Keep the floor clear   ·   Target " +
            (this.stage + 1) +
            " of 5   ·   Esc to cancel",
      550,
      h * 0.13,
    );
    if (this.stage < 0) return;
    const [x, y] = targets[this.stage];
    c.fillStyle = "#ff12ea";
    c.fillRect(x * 1100 - 46, y * h - 0.045 * h, 92, 0.09 * h);
  }
  read(t, video, ctx, projection) {
    this.start ??= t;
    const age = t - this.start;
    if (age > 3500)
      return "Camera could not see a stable target. Check that the LED floor is visible and retry.";
    if (age < 480 || video.readyState < 2 || video.currentTime === this.last)
      return;
    this.last = video.currentTime;
    const w = 320,
      h = Math.round((w * video.videoHeight) / video.videoWidth);
    if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
      ctx.canvas.width = w;
      ctx.canvas.height = h;
    }
    ctx.drawImage(video, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    if (this.stage < 0 || this.stage === 5) {
      this.reads.push(data);
      if (this.reads.length < 9) return;
      const avg = new Uint8ClampedArray(data.length);
      for (let i = 0; i < avg.length; i++) {
        let sum = 0;
        for (const f of this.reads) sum += f[i];
        avg[i] = sum / this.reads.length;
      }
      if (this.stage === 5) return { map: this.map, reference: avg };
      this.background = avg;
    } else {
      const p = locate(data, this.background, w, h);
      if (!p) return;
      if (this.reads.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.022))
        this.reads = [];
      this.reads.push(p);
      if (this.reads.length < 5) return;
      this.points.push(
        [0, 1].map(
          (i) => this.reads.reduce((a, b) => a + b[i], 0) / this.reads.length,
        ),
      );
      if (this.stage === 4) {
        this.map = align(this.points, projection);
        if (!this.map) return "Center check failed. Clear the floor and retry.";
      }
    }
    this.stage++;
    this.start = t;
    this.reads = [];
  }
}
