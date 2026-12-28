import { chromium } from "playwright";
import assert from "node:assert/strict";
import { targets } from "./engine/calibration.mjs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", console.error);
  let poseRequested = false;
  page.on("request", (req) => {
    if (req.url().includes("/pose.task")) poseRequested = true;
  });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const v = document.createElement("canvas");
      v.width = 920;
      v.height = 520;
      const c = v.getContext("2d");
      setInterval(() => {
        c.fillStyle = window.shoes ? "#0d8f88" : "#eee";
        c.fillRect(0, 0, 920, 520);
        if (window.shoes)
          for (const x of [431, 320]) {
            c.fillStyle = "#111";
            c.beginPath();
            c.ellipse(x, 260, 14, 34, 0, 0, Math.PI * 2);
            c.fill();
          }
        if (window.head) {
          c.fillStyle = "#111";
          c.beginPath();
          c.arc(window.head[0] * 920, window.head[1] * 520, 33, 0, 7);
          c.fill();
        }
      }, 33);
      return v.captureStream(30);
    };
  });
  await page.goto("http://127.0.0.1:3000");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Camera");
  const video = page.locator("video");
  await video.waitFor();
  const { width: w, height: h } = await video.boundingBox();
  for (const [x, y] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ])
    await video.click({ position: { x: 2 + x * (w - 4), y: 2 + y * (h - 4) } });
  await click("Apply calibration");
  await page.evaluate(() => (window.shoes = true));
  await page.getByText(/2 tracking points · Shoes/).waitFor();
  assert.equal(poseRequested, false);
  await page.waitForTimeout(400);
  assert.ok(
    await page.locator("canvas").evaluate((canvas) => {
      const ctx = canvas.getContext("2d"),
        w = canvas.width,
        h = canvas.height;
      const data = ctx.getImageData(
        w * 0.55,
        h * 0.46,
        w * 0.22,
        h * 0.08,
      ).data;
      return data.some(
        (v, i) =>
          i % 4 === 0 && v > 220 && data[i + 1] > 220 && data[i + 2] > 220,
      );
    }),
    "Direct shoe contact should kick the ball",
  );
  await page.evaluate(() => (window.shoes = false));
  await page.getByText(/0 tracking points · Shoes/).waitFor();
  await click("Reset");
  await click("Settings");
  await page.getByLabel("Tracking mode").selectOption("head");
  await page.getByLabel("Camera height (cm)").fill("270");
  await page.getByLabel("Player height (cm)").fill("180");
  await click("Start 5-point calibration");
  await page.waitForFunction(() => !!document.fullscreenElement);
  const previewVisible = (visible) =>
    page.waitForFunction((expected) => {
      const canvas = document.fullscreenElement;
      const red = canvas
        .getContext("2d")
        .getImageData(canvas.width - 80, canvas.height - 80, 1, 1).data[0];
      return red > 200 === expected;
    }, visible);
  await previewVisible(true);
  await page.keyboard.press("v");
  await previewVisible(false);
  await page.keyboard.press("v");
  await previewVisible(true);
  for (const [x, y] of targets) {
    await page.evaluate(
      (pt) => (window.head = pt),
      [0.5 + 3 * (x - 0.5), 0.5 + 3 * (y - 0.5)],
    );
    if (x === targets[0][0] && y === targets[0][1]) {
      await page.waitForFunction(() => {
        const canvas = document.fullscreenElement;
        const data = canvas
          .getContext("2d")
          .getImageData(canvas.width - 360, canvas.height - 230, 340, 210).data;
        for (let i = 0; i < data.length; i += 4)
          if (data[i] === 192 && data[i + 1] === 250 && data[i + 2] === 96)
            return true;
        return false;
      });
    }
    await page.waitForTimeout(2350);
  }
  await page.getByText(/5-point active/).waitFor();
  assert.equal(await page.evaluate(() => !!document.fullscreenElement), false);
  await click("Settings");
  await click("Clear 5-point calibration");
  await click("Close");
  // At 40% of the camera width, raw contact misses the ball. Height correction
  // puts the player near 46.7%, within the ball's collision radius.
  await page.evaluate(() => (window.head = [0.4, 0.5]));
  await page.waitForTimeout(900);
  await click("Reset");
  await page.waitForTimeout(550);
  assert.ok(
    await page.locator("canvas").evaluate((canvas) => {
      const ctx = canvas.getContext("2d"),
        w = canvas.width,
        h = canvas.height;
      const data = ctx.getImageData(
        Math.floor(0.56 * w),
        Math.floor(0.46 * h),
        Math.floor(0.25 * w),
        Math.floor(0.08 * h),
      ).data;
      let white = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i] > 205 && data[i + 1] > 205 && data[i + 2] > 205) white++;
      return white > 80;
    }),
    "Expected the corrected marker to push the white ball right",
  );
  await page.reload();
  await page.getByText("System online").waitFor();
  await click("Settings");
  await page.getByLabel("Tracking mode").selectOption("head");
  assert.equal(await page.getByLabel("Camera height (cm)").inputValue(), "270");
  console.log("Fullscreen calibration and saved heights passed");
} finally {
  await browser.close();
}
