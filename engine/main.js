import { pitch, draw, cameraPreview } from "./render.js";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { overheadTracker } from "./overhead.mjs";
import { shoeTracker, tapeTracker } from "./shoes.mjs";
import { FloorSetup } from "./floor.mjs";
import { playerTracker } from "./players.mjs";
import {
  defaults,
  valid,
  compensate,
  Session,
  renderSession,
} from "./calibration.mjs";
function projection(points) {
  const a = points.flatMap(([x, y], i) => {
    let u = +(i === 1 || i === 2),
      v = +(i >= 2);
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ];
  });
  for (let i = 0; i < 8; i++) {
    const k = a.findIndex((r, j) => j >= i && Math.abs(r[i]) > 1e-8);
    if (k < 0) return;
    [a[i], a[k]] = [a[k], a[i]];
    a[i] = a[i].map((x) => x / a[i][i]);
    for (let j = 0; j < 8; j++)
      if (i !== j) a[j] = a[j].map((x, l) => x - a[j][i] * a[i][l]);
  }
  const [A, B, C, D, E, F, G, H] = a.map((r) => r[8]);
  if (
    points.some(
      ([x, y]) =>
        (G * x + H * y + 1) * (G * points[0][0] + H * points[0][1] + 1) <= 0,
    )
  )
    return;
  return ({ x, y }) => [
    (A * x + B * y + C) / (G * x + H * y + 1),
    (D * x + E * y + F) / (G * x + H * y + 1),
  ];
}
export function mount(canvas, video, update, fps, message) {
  const head = overheadTracker();
  const people = playerTracker();
  const sample = document.createElement("canvas");
  const pixels = sample.getContext("2d", { willReadFrequently: true });
  let mode = "shoes";
  const trackers = { shoes: shoeTracker(), tape: tapeTracker(), head };
  const needsPose = () => mode === "body" || mode === "feet";
  let heights = defaults,
    residual = null,
    session = null,
    floorReady = false,
    scanned = false;
  function projectHead(p) {
    const base = compensate(transform(p), heights);
    return residual && !session ? residual(base) : base;
  }
  function fullscreenChange() {
    if (session && document.fullscreenElement !== canvas) finish("Cancelled");
  }
  function finish(result) {
    const done = session.done;
    session = null;
    clearTracking();
    done(result);
  }
  document.addEventListener("fullscreenchange", fullscreenChange);
  function clearTracking() {
    people.reset();
    for (const tracker of Object.values(trackers)) tracker.reset();
    poses = [];
    players = [];
    lastVideo = -1;
  }
  const c = canvas.getContext("2d"),
    bg = document.createElement("canvas");
  let h = 500,
    ball,
    score,
    paused = false,
    players = [],
    poses = [],
    stream,
    model,
    version = 0,
    frame,
    last = performance.now(),
    since = last,
    count = 0,
    lastVideo = -1,
    lastFrameTime = 0,
    transform = ({ x, y }) => [x, y];
  const mouse = { x: 362, y: 300 };
  function resize() {
    if (stream && !session) clearTracking();
    h = (1100 * canvas.clientHeight) / canvas.clientWidth;
    const scale = Math.min(3, (canvas.clientWidth * devicePixelRatio) / 1100);
    canvas.width = bg.width = 1100 * scale;
    canvas.height = bg.height = h * scale;
    let ctx = bg.getContext("2d");
    ctx.scale(scale, scale);
    pitch(ctx, h);
    c.scale(scale, scale);
    if (ball && !session) ball.y = h / 2;
    mouse.y = h * 0.59;
  }
  function center() {
    ball = { x: 550, y: h / 2, vx: 0, vy: 0, angle: 0 };
  }
  function reset() {
    people.reset();
    center();
    score = [0, 0];
    update(score);
    paused = false;
    mouse.x = 362;
    mouse.y = h * 0.59;
    players = [];
  }
  function move(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) * 1100) / r.width;
    mouse.y = ((e.clientY - r.top) * h) / r.height;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  reset();
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerdown", move);
  function stop() {
    if (session) finish("Cancelled");
    floorReady = false;
    scanned = false;
    trackers.shoes.setFloor(null);
    residual = null;
    version++;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    clearTracking();
  }
  async function start(deviceId) {
    stop();
    const id = version;
    const s = await navigator.mediaDevices.getUserMedia({
      video: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    if (id !== version) {
      s.getTracks().forEach((t) => t.stop());
      return false;
    }
    stream = s;
    transform = ({ x, y }) => [x, y];
    video.srcObject = s;
    await video.play();
    if (id !== version) return false;
    if (needsPose()) await loadPose(id);
    return id === version;
  }
  let loading;
  async function loadPose(id) {
    if (!model && loading !== id) {
      loading = id;
      try {
        const files = await FilesetResolver.forVisionTasks("/wasm");
        const detector = await PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/pose.task" },
          runningMode: "VIDEO",
          numPoses: 4,
          minPoseDetectionConfidence: 0.4,
        });
        if (id !== version) {
          detector.close();
          return false;
        }
        model = detector;
      } finally {
        if (loading === id) loading = undefined;
      }
    }
  }
  function track(t) {
    if (!stream) {
      if (!players.length) players = [{ ...mouse }];
      players[0].target = mouse;
      return;
    }
    if (video.readyState < 2 || lastVideo === video.currentTime) {
      if (!needsPose() && t - lastFrameTime > 110) {
        for (const player of players)
          if (player.source) player.source.stale = true;
        session?.capture(null, t);
        if (t - lastFrameTime > 420) players = [];
      }
      return;
    }
    lastFrameTime = t;
    lastVideo = video.currentTime;
    if (!needsPose()) {
      const direct = mode !== "head";
      const project = direct ? transform : projectHead;
      const w = direct ? 320 : 230,
        height = Math.round((w * video.videoHeight) / video.videoWidth);
      if (sample.width !== w || sample.height !== height) {
        sample.width = w;
        sample.height = height;
      }
      pixels.drawImage(video, 0, 0, w, height);
      const points = trackers[mode].scan(
        pixels.getImageData(0, 0, w, height).data,
        w,
        height,
        t,
        (p) => {
          if (session) return true;
          const [u, v] = project(p);
          if (direct && mode === "shoes" && scanned)
            return u > 0.055 && u < 0.945 && v > 0.075 && v < 0.925;
          return u >= 0 && u <= 1 && v >= 0 && v <= 1;
        },
        {
          limit: session ? 1 : direct ? 8 : api.limit,
          flicker: api.flicker,
          radius: session ? 0 : residual?.radius,
        },
      );
      const previous = players;
      const mapped = points.map((point) => {
        const [u, v] = project(point);
        const target = { x: u * 1100, y: v * h };
        if (direct) return { ...target, target, source: point };
        const old = previous.find((p) => p.source?.id === point.id);
        return { ...(old || target), target, source: point };
      });
      players = direct
        ? people.update(mapped, t, api.limit).map((g) => {
            const old = previous.find((p) => p.id === g.id);
            const feet = g.feet.map((foot) => {
              const prev = old?.feet.find(
                (p) => p.source.id === foot.source.id,
              );
              return prev ? { ...foot, x: prev.x, y: prev.y } : foot;
            });
            return {
              ...g,
              feet,
              target: { x: g.x, y: g.y },
              x: old?.x ?? g.x,
              y: old?.y ?? g.y,
            };
          })
        : mapped;
      if (session) {
        const point = points[0];
        const result = session.capture(
          point && !point.stale ? projectHead(point) : null,
          t,
          point?.r,
        );
        if (result !== undefined) {
          if (result) {
            result.radius = session.radii.sort((a, b) => a - b)[2];
            residual = result;
          }
          finish(result ? "Applied" : "Inconsistent samples. Please retry.");
        }
      }
      message(
        "Camera active · " +
          players.length +
          (direct
            ? players.length === 1
              ? " player · "
              : " players · "
            : " tracking points · ") +
          (direct ? (mode === "tape" ? "Pink tape" : "Shoes") : "Overhead") +
          (scanned ? " · Floor aligned" : "") +
          (!direct && residual ? " · 5-point active" : ""),
      );
      return;
    }
    if (!model) return;
    const next = [];
    poses = model.detectForVideo(video, t).landmarks;
    for (let pose of poses) {
      let feet = [pose[31], pose[32]].filter((p) => p.visibility > 0.45);
      if (mode === "body")
        feet = [
          {
            x: (pose[23].x + pose[24].x) / 2,
            y: (pose[23].y + pose[24].y) / 2,
          },
        ];
      for (let p of feet) {
        let [u, v] = transform(p);
        if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) continue;
        let target = { x: u * 1100, y: v * h },
          best = 170,
          old;
        for (let q of players) {
          let d = Math.hypot(q.x - target.x, q.y - target.y);
          if (d < best) {
            old = q;
            best = d;
          }
        }
        if (old) players.splice(players.indexOf(old), 1);
        next.push({ ...(old || target), target, source: p });
      }
    }
    players = next;
    message("Camera active · " + players.length + " tracking points");
  }
  function advance(p, dt) {
    let dx = p.target.x - p.x,
      dy = p.target.y - p.y,
      s = Math.min(
        stream ? dt * 18 : 1,
        (dt * 1900) / (Math.hypot(dx, dy) || 1),
      );
    p.x += dx * s;
    p.y += dy * s;
    p.vx = (dx * s) / dt;
    p.vy = (dy * s) / dt;
  }
  function step(dt) {
    const b = ball;
    for (let player of players) {
      advance(player, dt);
      let p = player;
      if (player.feet) {
        // One visible marker and at most one contact per player. An empty
        // gap between feet must not kick a ball that rolls through it.
        let nearest = Infinity;
        p = null;
        for (const foot of player.feet) {
          advance(foot, dt);
          const d = Math.hypot(foot.x - b.x, foot.y - b.y);
          if (d < nearest) {
            nearest = d;
            p = foot;
          }
        }
      }
      if (!p || paused || player.source?.stale) continue;
      let x = b.x - p.x,
        y = b.y - p.y,
        d = Math.hypot(x, y);
      if (d < 56) {
        let nx = d ? x / d : 1,
          ny = d ? y / d : 0;
        let speed = Math.min(
          1800,
          Math.max(210, (p.vx * nx + p.vy * ny) * 1.22) * api.speed,
        );
        let impulse = Math.max(0, speed - b.vx * nx - b.vy * ny);
        b.vx += nx * impulse;
        b.vy += ny * impulse;
        b.x += nx * (56 - d);
        b.y += ny * (56 - d);
      }
    }
    if (paused) return;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += (Math.hypot(b.vx, b.vy) * dt) / 24;
    b.vx *= Math.exp(-0.86 * dt);
    b.vy *= Math.exp(-0.86 * dt);
    if (b.y < 52 || b.y > h - 52) {
      b.y = Math.max(52, Math.min(h - 52, b.y));
      b.vy *= -0.84;
    }
    if (b.x < 58 || b.x > 1042) {
      if (Math.abs(b.y - h / 2) < 64) {
        score[+(b.x < 58)]++;
        update([...score]);
        center();
      } else {
        b.x = Math.max(58, Math.min(1042, b.x));
        b.vx *= -0.84;
      }
    }
  }
  function tick(t) {
    let elapsed = Math.min(0.06, (t - last) / 1000);
    last = t;
    if (session instanceof FloorSetup) {
      session.draw(c, h, bg);
      const result = session.read(t, video, pixels, projection);
      if (typeof result === "string") finish(result);
      else if (result) {
        transform = result.map;
        floorReady = true;
        scanned = true;
        residual = null;
        trackers.shoes.setFloor(result.reference);
        center();
        finish("Aligned");
      }
      frame = requestAnimationFrame(tick);
      return;
    }
    try {
      track(t);
    } catch {
      stop();
      message("Tracking interrupted. Switch to Simulation and reconnect.");
    }
    if (session) {
      renderSession(c, h, session, players[0]?.source, video.readyState >= 2);
      if (api.preview && video.readyState >= 2)
        cameraPreview(c, video, [], players, h, mode, true);
      frame = requestAnimationFrame(tick);
      return;
    }
    while (elapsed > 0) {
      let d = Math.min(0.006, elapsed);
      step(d);
      elapsed -= d;
    }
    c.drawImage(bg, 0, 0, 1100, h);
    draw(
      c,
      ball,
      api.markers ? players.filter((p) => !p.source?.stale) : [],
      !stream,
    );
    if (paused) {
      c.fillStyle = "#061519aa";
      c.fillRect(0, 0, 1100, h);
      if (document.fullscreenElement) {
        c.fillStyle = "white";
        c.font = "24px Arial";
        c.textAlign = "center";
        c.fillText("Paused · Space to resume", 550, h / 2);
      }
    }
    if (stream && api.preview && video.readyState >= 2)
      cameraPreview(c, video, poses, players, h, mode);
    count++;
    if (t - since >= 1000) {
      fps(Math.round((count * 1000) / (t - since)));
      since = t;
      count = 0;
    }
    frame = requestAnimationFrame(tick);
  }
  const api = {
    flicker: true,
    limit: 4,
    trackingOptions(limit, flicker) {
      api.limit = limit;
      api.flicker = flicker;
      clearTracking();
    },
    get calibrating() {
      return !!session;
    },
    get calibrated() {
      return !!residual;
    },
    get floorReady() {
      return floorReady;
    },
    scanFloor(done) {
      if (!stream || session) return false;
      clearTracking();
      session = new FloorSetup();
      session.done = done;
      return true;
    },
    configure(settings) {
      if (!valid(settings)) return;
      heights = settings;
      residual = null;
      clearTracking();
    },
    begin(done) {
      if (!floorReady || mode !== "head" || !stream || session) return false;
      clearTracking();
      session = new Session();
      session.done = done;
      return true;
    },
    set mode(value) {
      mode = value;
      clearTracking();
      if (stream && needsPose() && !model) {
        const id = version;
        message("Loading pose model…");
        loadPose(id).catch(() => {
          if (id === version && needsPose())
            message("Pose model unavailable. Choose Direct shoes in Settings.");
        });
      }
    },
    reset,
    start,
    stop,
    speed: 1,
    markers: true,
    preview: true,
    toggle: () => (paused = !paused),
    map(points) {
      let f = projection(points);
      if (!f) return false;
      transform = f;
      scanned = false;
      trackers.shoes.setFloor(null);
      floorReady = true;
      residual = null;
      clearTracking();
      return true;
    },
    destroy() {
      document.removeEventListener("fullscreenchange", fullscreenChange);
      stop();
      model?.close();
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", move);
    },
  };
  frame = requestAnimationFrame(tick);
  return api;
}
