import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  p.setDefaultTimeout(7000);
  await p.addInitScript(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    const capture = media.getUserMedia.bind(media);
    media.enumerateDevices = async () =>
      ["Front", "Overhead"].map((label) => ({
        kind: "videoinput",
        deviceId: label,
        label,
      }));
    media.getUserMedia = async ({ video }) => {
      const { deviceId, ...options } = video;
      window.selectedCamera = deviceId?.exact;
      window.previousTrack = window.currentTrack;
      const stream = await capture({ video: options });
      window.currentTrack = stream.getVideoTracks()[0];
      return stream;
    };
  });
  await p.goto("http://127.0.0.1:3000");
  await p.getByText("System online").waitFor();
  await p.waitForTimeout(1100);
  await p.screenshot({ path: "preview.png" });
  let b = await p.locator("canvas").boundingBox();
  for (let x of [0.36, 0.51]) {
    await p.mouse.move(b.x + b.width * x, b.y + b.height / 2);
    await p.waitForTimeout(200);
  }
  await p.waitForTimeout(700);
  console.log(await p.locator("body").innerText());
  assert.equal(await p.locator(".score span").first().innerText(), "1");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Reset");
  assert.equal(await p.locator(".score span").first().innerText(), "0");
  await click("Pause");
  await p.getByText("Paused", { exact: true }).waitFor();
  await click("Resume");
  await click("Camera");
  await p.locator("video").waitFor();
  const source = p.getByLabel("Camera source");
  await source.selectOption("Front");
  await p.locator("video").waitFor();
  assert.equal(await p.evaluate(() => window.selectedCamera), "Front");
  await p.locator("video").click({ position: { x: 5, y: 5 } });
  await source.selectOption("Overhead");
  await p.locator("video").waitFor();
  await p.getByText(/0\/4/).waitFor();
  assert.equal(await p.evaluate(() => window.selectedCamera), "Overhead");
  assert.equal(
    await p.evaluate(() => window.previousTrack.readyState),
    "ended",
  );
  for (let [x, y] of [
    [5, 5],
    [440, 5],
    [440, 200],
    [5, 200],
  ])
    await p.locator("video").click({ position: { x, y } });
  await click("Apply calibration");
  await p.getByText(/players? · Shoes/).waitFor();
  const inset = () =>
    p.locator("canvas").evaluate((canvas) => {
      const ctx = canvas.getContext("2d");
      const scale = canvas.width / 1100;
      const image = ctx.getImageData(
        canvas.width - 120 * scale,
        canvas.height - 92 * scale,
        85 * scale,
        65 * scale,
      );
      return (
        image.data.reduce((sum, v, i) => (i % 4 === 1 ? sum + v : sum), 0) /
        (image.width * image.height)
      );
    });
  const visible = await inset();
  await p.keyboard.press("v");
  await p.waitForTimeout(300);
  const hidden = await inset();
  assert.ok(Math.abs(visible - hidden) > 10);
  await p.keyboard.press("v");
  await p.waitForTimeout(300);
  assert.ok(Math.abs((await inset()) - hidden) > 10);
  await click("Simulation");
  console.log("Passed");
} finally {
  await browser.close();
}
