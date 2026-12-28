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
  for (let [x, y] of [
    [5, 5],
    [440, 5],
    [440, 200],
    [5, 200],
  ])
    await p.locator("video").click({ position: { x, y } });
  await click("Apply calibration");
  await p.getByText(/tracking points/).waitFor();
  await click("Simulation");
  console.log("Passed");
} finally {
  await browser.close();
}
