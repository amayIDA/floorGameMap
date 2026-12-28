import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(13000);
  await p.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const camera = document.createElement("canvas");
      camera.width = 640;
      camera.height = 360;
      const ctx = camera.getContext("2d");
      // Rotate the display in the camera feed and leave a margin on each side.
      setInterval(() => {
        ctx.fillStyle = "#111";
        ctx.fillRect(0, 0, 640, 360);
        ctx.save();
        ctx.translate(640, 360);
        ctx.rotate(Math.PI);
        ctx.drawImage(document.querySelector("canvas"), 32, 18, 576, 324);
        if (window.person) {
          ctx.fillStyle = "#645333";
          for (const x of [190, 227]) {
            ctx.beginPath();
            ctx.ellipse(x, 120, 7, 14, 0.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }, 33);
      return camera.captureStream(30);
    };
  });
  await p.goto("http://127.0.0.1:3000");
  await p.getByRole("button", { name: "Camera", exact: true }).click();
  await p.getByText("Scan empty floor", { exact: true }).click();
  await p.waitForFunction(() =>
    document.body.textContent.includes("Floor aligned"),
  );
  await p.waitForTimeout(500);
  assert.match(await p.locator("body").textContent(), /0 players/);
  // The LIVE dot is in the preview, on the same fullscreen game canvas.
  const preview = (visible) =>
    p.waitForFunction((expected) => {
      const canvas = document.fullscreenElement;
      const scale = canvas.width / 1100;
      const [r, g, b] = canvas
        .getContext("2d")
        .getImageData(
          canvas.width - 209 * scale,
          canvas.height - 117.5 * scale,
          1,
          1,
        ).data;
      return (r > 160 && g > 215 && b < 140) === expected;
    }, visible);
  await preview(true);
  await p.keyboard.press("v");
  await preview(false);
  await p.keyboard.press("v");
  await preview(true);
  await p.evaluate(() => (window.person = true));
  await p.waitForFunction(() =>
    document.body.textContent.includes("1 player · Shoes"),
  );
  await p.waitForTimeout(300);
  assert.ok(
    await p.evaluate(() => {
      const canvas = document.fullscreenElement;
      const ctx = canvas.getContext("2d");
      const data = ctx.getImageData(
        canvas.width * 0.22,
        canvas.height * 0.23,
        canvas.width * 0.19,
        canvas.height * 0.16,
      ).data;
      let lime = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i] > 160 && data[i + 1] > 210 && data[i + 2] < 145) lime++;
      return lime > 30;
    }),
    "Single player marker should be in the upper left despite 180 degree camera rotation",
  );
  console.log("Automatic alignment, empty floor and brown shoes passed");
} finally {
  await browser.close();
}
