import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("CON", m.text()); });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 30000 });
await page.waitForTimeout(500);
const n = await page.evaluate(() => {
  // inspect if songs loaded via any global? just click
  return document.body.innerText.includes("1274");
});
console.log("has1274", n);
await page.getByRole("button", { name: "随机抽歌" }).first().click();
await page.waitForTimeout(900);
const dlg = await page.locator('[role="dialog"]').innerText().catch(() => "NO DIALOG");
console.log("DIALOG TEXT:\n", dlg);
await page.screenshot({ path: "/workspace/screenshots/random-2.png" });
await page.getByRole("button", { name: "再来一首" }).click();
await page.waitForTimeout(700);
console.log("AFTER REROLL:\n", await page.locator('[role="dialog"]').innerText());
await page.screenshot({ path: "/workspace/screenshots/random-3.png" });
await browser.close();
