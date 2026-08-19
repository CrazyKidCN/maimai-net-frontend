import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
async function go(name, url, w=1280, h=800) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on("pageerror", e => errors.push(name+": "+e.message));
  page.on("console", m => { if (m.type()==="error") errors.push(name+": "+m.text()); });
  await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  const title = await page.title();
  const header = await page.locator("header").innerText();
  const h1 = await page.locator("h1").first().innerText().catch(()=>"");
  await page.screenshot({ path: `/workspace/screenshots/${name}.png` });
  console.log(name, { title, overflow, header: header.replace(/\n/g," | "), h1 });
  await page.close();
}
await go("nav-home", "http://127.0.0.1:8080/");
await go("nav-db", "http://127.0.0.1:8080/database");
await go("nav-songs", "http://127.0.0.1:8080/songs");
await go("nav-home-m", "http://127.0.0.1:8080/", 390, 844);
await go("nav-db-m", "http://127.0.0.1:8080/database", 390, 844);
console.log("errors", errors);
await browser.close();
