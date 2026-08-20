/**
 * Renders public/og.jpg — the 1200x630 share card X, Google and 微信 unfurl.
 *
 * The ratio is load-bearing: X only renders `summary_large_image` when the
 * image is close to 1.91:1, so a square card silently degrades to a small
 * thumbnail. Re-run after brand or copy changes:
 *
 *   node scripts/make-og-card.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const WIDTH = 1200;
const HEIGHT = 630;

const asDataUrl = async (file, mime) =>
  `data:${mime};base64,${(await readFile(join(root, file))).toString("base64")}`;

const songCount = JSON.parse(
  await readFile(join(root, "src/data/maidata.json"), "utf8"),
).length;

const bg = await asDataUrl("public/prism-bg.png", "image/png");
const logo = await asDataUrl("public/dila-bear.png", "image/png");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800&family=Noto+Sans+SC:wght@400;500;700&display=swap">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden;
    font-family: "Noto Sans SC", sans-serif; color: #4a3560;
    background: #c9e8f4 url("${bg}") center top / cover no-repeat;
  }
  .sheet {
    position: absolute; inset: 0; display: flex; align-items: center;
    gap: 56px; padding: 0 76px;
    background: linear-gradient(100deg, rgba(255,255,255,.9) 0%, rgba(255,255,255,.78) 46%, rgba(255,255,255,.28) 72%, rgba(255,255,255,.06) 100%);
  }
  .copy { flex: 1; min-width: 0; }
  .eyebrow {
    display: inline-flex; align-items: center; gap: 12px;
    padding: 10px 22px; border-radius: 999px;
    background: #fff; box-shadow: 0 10px 24px -14px rgba(196,176,242,.9);
    font-size: 24px; font-weight: 500; color: #7a648c;
  }
  .dot { width: 12px; height: 12px; border-radius: 999px; background: #ff8eb8; }
  h1 {
    margin-top: 30px; font-family: "M PLUS Rounded 1c", sans-serif;
    font-weight: 800; font-size: 82px; line-height: 1.1; letter-spacing: -.03em;
  }
  .lede { margin-top: 22px; font-size: 31px; line-height: 1.5; color: #6b5580; }
  .pills { display: flex; gap: 12px; margin-top: 34px; }
  .pill {
    padding: 12px 24px; border-radius: 999px; background: rgba(255,255,255,.92);
    font-family: "M PLUS Rounded 1c", sans-serif; font-weight: 700;
    font-size: 24px; color: #5a4a82;
    box-shadow: 0 10px 22px -16px rgba(90,74,130,.8);
  }
  .pill.hot { background: #ff8eb8; color: #fff; }
  .art { width: 372px; flex: none; filter: drop-shadow(0 26px 44px rgba(90,74,130,.34)); }
  .art img { width: 100%; display: block; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="copy">
      <span class="eyebrow"><span class="dot"></span>maimai-net.cn · 非官方粉丝站</span>
      <h1>舞萌DX 国服曲库</h1>
      <p class="lede">${songCount.toLocaleString("zh-CN")} 首曲目的标准 / DX 谱面等级、<br>封面索引与随机抽歌</p>
      <div class="pills">
        <span class="pill hot">歌曲数据库</span>
        <span class="pill">难度查询</span>
        <span class="pill">随机抽歌</span>
      </div>
    </div>
    <div class="art"><img src="${logo}" alt=""></div>
  </div>
</body>
</html>`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--no-sandbox"],
});
// Exactly 1200x630 so og:image:width/height stay truthful for every scraper.
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
await page.setContent(html, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
const shot = await page.screenshot({ type: "jpeg", quality: 92 });
await browser.close();

await writeFile(join(root, "public/og.jpg"), shot);
console.log(
  `public/og.jpg written — ${WIDTH}x${HEIGHT}, ${Math.round(shot.length / 1024)} KB`,
);
