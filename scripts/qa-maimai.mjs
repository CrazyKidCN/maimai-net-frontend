import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

await mkdir("/workspace/screenshots", { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });

async function shot(name, fn) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await fn(page);
  await page.screenshot({ path: `/workspace/screenshots/${name}.png`, fullPage: false });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  console.log(name, { title: await page.title(), overflow, errors });
  await page.close();
}

await shot("home-full", async (page) => {
  await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(400);
});

await shot("home-lower", async (page) => {
  await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 30000 });
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(400);
});

await shot("random", async (page) => {
  await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "随机抽歌" }).first().click();
  await page.waitForTimeout(800);
});

await shot("songs", async (page) => {
  await page.goto("http://127.0.0.1:8080/songs", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(1200);
});

await shot("login", async (page) => {
  await page.goto("http://127.0.0.1:8080/login", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(300);
});

{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "/workspace/screenshots/mobile-home.png" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  console.log("mobile-home", { overflow, sw: await page.evaluate(() => document.documentElement.scrollWidth), cw: await page.evaluate(() => document.documentElement.clientWidth), errors });
  await page.evaluate(() => window.scrollTo(0, 700));
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/workspace/screenshots/mobile-home-2.png" });
  await page.goto("http://127.0.0.1:8080/songs", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: "/workspace/screenshots/mobile-songs.png" });
  const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  console.log("mobile-songs", { overflow: overflow2, errors });
  await page.close();
}

await browser.close();
