import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];

async function shot(name, w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type()==="error") errors.push(m.text()); });
  await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  const headerText = await page.locator("header").innerText();
  const logo = await page.locator("header img").first().getAttribute("src");
  const ring = await page.locator("img[src='/dila-bear.png']").count();
  await page.screenshot({ path: `/workspace/screenshots/${name}.png` });
  console.log(name, { overflow, headerText: headerText.slice(0,120), logo, ringCount: ring });
  await page.close();
}

await shot("logo-desktop", 1280, 800);
await shot("logo-mobile", 390, 844);
console.log("errors", errors);
await browser.close();
