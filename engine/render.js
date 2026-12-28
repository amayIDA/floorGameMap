export function pitch(c, h) {
  const w = 1100,
    m = h / 2;
  c.fillStyle = "#073c36";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i += 2) {
    c.fillStyle = "#4fffc508";
    c.fillRect((i * w) / 14, 0, w / 14, h);
  }
  let g = c.createRadialGradient(550, m, 10, 550, m, 610);
  g.addColorStop(0, "#00a57842");
  g.addColorStop(1, "#000f21b0");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#84ffdb23";
  for (let x = 6; x < w; x += 12)
    for (let y = 6; y < h; y += 12) c.fillRect(x, y, 1.3, 1.3);
  c.lineWidth = 2;
  c.strokeStyle = "#73f6c980";
  c.shadowColor = "#49ffc0";
  c.shadowBlur = 7;
  c.strokeRect(34, 28, 1032, h - 56);
  c.beginPath();
  c.moveTo(550, 28);
  c.lineTo(550, h - 28);
  c.stroke();
  circle(c, 550, m, 91);
  c.stroke();
  for (let j = 0; j < 2; j++) {
    c.save();
    if (j) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    c.strokeRect(34, m - 121, 144, 242);
    c.strokeRect(34, m - 70, 60, 140);
    c.beginPath();
    c.arc(136, m, 68, -0.9, 0.9);
    c.stroke();
    c.fillStyle = "#80fcdba8";
    circle(c, 136, m, 3);
    c.fill();
    for (let k of [1, -1]) {
      c.save();
      c.translate(34, k === 1 ? 28 : h - 28);
      c.scale(1, k);
      c.beginPath();
      c.arc(0, 0, 22, 0, Math.PI / 2);
      c.stroke();
      c.restore();
    }
    let color = j ? "#ff8033" : "#21baff";
    let light = c.createLinearGradient(34, 0, 176, 0);
    light.addColorStop(0, color + "55");
    light.addColorStop(1, color + "00");
    c.fillStyle = light;
    c.fillRect(34, m - 120, 142, 240);
    c.shadowColor = color;
    c.shadowBlur = 18;
    c.strokeStyle = color;
    c.lineWidth = 4;
    c.fillStyle = j ? "#592716" : "#063c68";
    c.fillRect(6, m - 72, 28, 144);
    c.strokeRect(6, m - 72, 28, 144);
    c.strokeRect(6, m - 72, 28, 144);
    c.shadowBlur = 0;
    c.lineWidth = 1;
    c.strokeStyle = color + "aa";
    for (let y = m - 66; y < m + 72; y += 7) {
      c.beginPath();
      c.moveTo(7, y);
      c.lineTo(34, y);
      c.stroke();
    }
    for (let x = 13; x < 34; x += 7) c.strokeRect(x, m - 72, 0.1, 144);
    c.fillStyle = "white";
    c.fillRect(33, m - 72, 2, 144);
    c.restore();
  }
}
function circle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
}
export function draw(c, b, players, mouse) {
  for (let { x, y } of players) {
    c.save();
    c.translate(x, y);
    c.strokeStyle = "#c3ff66";
    c.lineWidth = 2;
    c.fillStyle = "#bbff4722";
    c.shadowColor = "#bdff52";
    c.shadowBlur = 12;
    circle(c, 0, 0, 32);
    c.fill();
    c.stroke();
    c.shadowBlur = 0;
    c.setLineDash([4, 5]);
    circle(c, 0, 0, 40);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#c3ff66";
    if (mouse) {
      c.beginPath();
      c.roundRect(-22, -71, 44, 21, 6);
      c.fill();
      c.fillStyle = "#172212";
      c.font = "bold 11px Arial";
      c.textAlign = "center";
      c.fillText("YOU", 0, -56);
    }
    c.fillStyle = "#c3ff66";
    c.rotate(0.4);
    for (let i of [-1, 1]) {
      c.save();
      c.translate(i * 7, i * 4);
      c.rotate(0.14 * i);
      c.beginPath();
      c.ellipse(0, -4, 5, 9, 0, 0, 7);
      c.fill();
      circle(c, 0, 9, 4);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  c.save();
  c.translate(b.x, b.y);
  c.shadowColor = "#000c";
  c.shadowBlur = 15;
  c.shadowOffsetY = 7;
  circle(c, 0, 0, 24);
  c.fillStyle = "white";
  c.fill();
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.clip();
  c.rotate(b.angle);
  c.fillStyle = "#141b26";
  c.strokeStyle = "#53606d";
  c.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    c.rotate((Math.PI * 2) / 5);
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(0, -18);
    c.stroke();
    c.beginPath();
    c.moveTo(0, -18);
    c.lineTo(8, -22);
    c.lineTo(6, -26);
    c.lineTo(-6, -26);
    c.lineTo(-8, -22);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(8, -22);
    c.lineTo(18.45, -14.4);
    c.stroke();
  }
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    c.lineTo(0, -9);
    c.rotate((2 * Math.PI) / 5);
  }
  c.fill();
  c.rotate(-b.angle);
  let g = c.createRadialGradient(-8, -10, 2, -5, -6, 30);
  g.addColorStop(0, "#ffffff44");
  g.addColorStop(0.55, "#ffffff00");
  g.addColorStop(1, "#00172a88");
  c.fillStyle = g;
  c.fillRect(-25, -25, 50, 50);
  c.restore();
}
const bones = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [27, 31],
  [24, 26],
  [26, 28],
  [28, 32],
];

export function cameraPreview(
  c,
  video,
  poses,
  players,
  h,
  mode,
  calibrating = false,
) {
  const ratio = video.videoWidth / video.videoHeight;
  const w = calibrating
    ? Math.min(300, h * 0.38 * ratio)
    : Math.min(208, h * 0.25 * ratio);
  const height = w / ratio;
  c.save();
  c.translate(1100 - w - 14, h - height - 14);
  c.beginPath();
  c.roundRect(0, 0, w, height, 9);
  c.shadowColor = "#0009";
  c.shadowBlur = 14;
  c.fillStyle = "#091013";
  c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = "#ffffff99";
  c.lineWidth = 2;
  c.stroke();
  c.clip();
  c.drawImage(video, 0, 0, w, height);
  c.lineCap = "round";
  for (const pose of poses) {
    c.beginPath();
    for (const [a, b] of bones) {
      if (pose[a].visibility < 0.45 || pose[b].visibility < 0.45) continue;
      c.moveTo(pose[a].x * w, pose[a].y * height);
      c.lineTo(pose[b].x * w, pose[b].y * height);
    }
    c.strokeStyle = "#001822";
    c.lineWidth = 3.5;
    c.stroke();
    c.strokeStyle = "#5eeaff";
    c.lineWidth = 1.8;
    c.stroke();
  }
  for (const { source, feet } of players) {
    if (!source) continue;
    // Keep shoe contacts inside the preview. The pitch shows one marker.
    for (const foot of feet ?? []) {
      const x = foot.source.x * w,
        y = foot.source.y * height;
      c.beginPath();
      c.moveTo(source.x * w, source.y * height);
      c.lineTo(x, y);
      c.strokeStyle = "#53eaff";
      c.lineWidth = 1.5;
      c.stroke();
      circle(c, x, y, 3);
      c.fillStyle = "#53eaff";
      c.fill();
      c.strokeStyle = "#06242b";
      c.stroke();
    }
    const color = source.stale || feet?.length === 0 ? "#ffba59" : "#c0fa60";
    if (source.r) {
      circle(c, source.x * w, source.y * height, source.r * w);
      c.lineWidth = 2;
      c.strokeStyle = color;
      c.stroke();
    }
    circle(c, source.x * w, source.y * height, feet ? 2 : 4);
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = "#102000";
    c.stroke();
  }
  if (calibrating) {
    c.restore();
    return;
  }
  c.fillStyle = "#070d11db";
  c.beginPath();
  c.roundRect(5, 5, 89, 17, 5);
  c.fill();
  c.fillStyle = "#c0fa60";
  circle(c, 13, 13.5, 2.5);
  c.fill();
  c.fillStyle = "white";
  c.font = "bold 9px Arial";
  c.fillText("LIVE", 20, 17);
  c.fillText(
    mode === "shoes" || mode === "tape"
      ? players.length
        ? players.length + (players.length === 1 ? " player" : " players")
        : "Search"
      : mode === "head"
        ? players.length
          ? players.length === 1
            ? "1 head"
            : players.length + " heads"
          : "Search"
        : poses.length + (poses.length === 1 ? " person" : " people"),
    48,
    17,
  );
  c.restore();
}
