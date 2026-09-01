/**
 * SEO regression check. Meta-tag breakage is silent — nothing on screen
 * changes when a canonical duplicates or og:image loses its origin — so assert
 * it against a running server.
 *
 *   node scripts/qa-seo.mjs                        # dev server
 *   node scripts/qa-seo.mjs http://127.0.0.1:3100  # production build
 *
 * Titles/descriptions are only checked for uniqueness and presence, so copy
 * edits do not break the run.
 */
const BASE = (process.argv[2] || "http://127.0.0.1:8080").replace(/\/$/, "");
const ORIGIN = "https://maimai-net.cn";
const CAT = encodeURIComponent("东方Project");

const passed = [];
const failed = [];
function check(name, pass, detail = "") {
  const line = `${pass ? "PASS" : "FAIL"} ${name}${detail ? ` :: ${detail}` : ""}`;
  (pass ? passed : failed).push(line);
  console.log(line);
}

const heads = new Map();
async function head(path) {
  if (!heads.has(path)) {
    const html = await (await fetch(BASE + path)).text();
    heads.set(path, { head: html.slice(0, html.indexOf("</head>")), html });
  }
  return heads.get(path);
}
const all = (src, re) => [...src.matchAll(re)].map((m) => m[1]);
const one = (src, re) => all(src, new RegExp(re.source, re.flags + "g"));

const INDEXABLE = [
  "/",
  "/database",
  "/songs",
  `/songs?cat=${CAT}`,
  "/random",
  "/kaleidxscope",
];
const NOINDEX = ["/login", "/songs?q=hot", "/songs?cat=nonsense"];

for (const path of INDEXABLE) {
  const { head: h } = await head(path);
  const titles = one(h, /<title>([^<]*)<\/title>/);
  const descs = one(h, /<meta name="description" content="([^"]*)"/);
  const canon = one(h, /<link rel="canonical" href="([^"]*)"/);
  const robots = one(h, /<meta name="robots" content="([^"]*)"/);

  check(`${path} 标题唯一且非空`, titles.length === 1 && titles[0].length > 0);
  check(`${path} 描述唯一且非空`, descs.length === 1 && descs[0].length > 0);
  check(
    `${path} robots 允许收录`,
    robots.length === 1 && robots[0].startsWith("index"),
    robots[0],
  );
  check(
    `${path} canonical 唯一且绝对`,
    canon.length === 1 && canon[0].startsWith(`${ORIGIN}/`),
    canon.join(","),
  );

  // X card: summary_large_image needs an absolute image plus matching dims.
  const card = one(h, /<meta name="twitter:card" content="([^"]*)"/);
  const ogImage = one(h, /<meta property="og:image" content="([^"]*)"/);
  const twImage = one(h, /<meta name="twitter:image" content="([^"]*)"/);
  const w = one(h, /<meta property="og:image:width" content="([^"]*)"/);
  const hgt = one(h, /<meta property="og:image:height" content="([^"]*)"/);
  const ogUrl = one(h, /<meta property="og:url" content="([^"]*)"/);
  check(
    `${path} X 卡片标签完整且不重复`,
    card.length === 1 &&
      card[0] === "summary_large_image" &&
      ogImage.length === 1 &&
      ogImage[0] === `${ORIGIN}/og.jpg` &&
      twImage.length === 1 &&
      twImage[0] === `${ORIGIN}/og.jpg` &&
      w[0] === "1200" &&
      hgt[0] === "630" &&
      ogUrl.length === 1,
    `card=${card.length} og:image=${ogImage.length} twitter:image=${twImage.length} ${w[0]}x${hgt[0]}`,
  );

  const ld = one(
    h,
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );
  let types = [];
  let ldOk = ld.length === 1;
  try {
    types = JSON.parse(ld[0])["@graph"].map((node) => node["@type"]);
    ldOk = ldOk && types.length > 0;
  } catch (err) {
    ldOk = false;
    types = [err.message];
  }
  check(`${path} JSON-LD 可解析`, ldOk, types.join(", "));
}

const titles = await Promise.all(
  INDEXABLE.map(
    async (p) => one((await head(p)).head, /<title>([^<]*)<\/title>/)[0],
  ),
);
check(
  "可收录页面标题互不相同",
  new Set(titles).size === titles.length,
  titles.join(" / "),
);

for (const path of NOINDEX) {
  const { head: h } = await head(path);
  const robots = one(h, /<meta name="robots" content="([^"]*)"/);
  const canon = one(h, /<link rel="canonical" href="([^"]*)"/);
  check(
    `${path} 已 noindex 且不带 canonical`,
    robots[0] === "noindex, nofollow" && canon.length === 0,
    `${robots[0]} canonical=${canon.length}`,
  );
}

// Baidu-specific and search-console tags live on every page via the root head.
const home = (await head("/")).head;
check(
  "百度移动适配 meta",
  home.includes('name="applicable-device" content="pc,mobile"'),
);
check(
  "keywords meta 含主关键词",
  /<meta name="keywords" content="[^"]*舞萌DX/.test(home),
);
check(
  "og:site_name 唯一",
  one(home, /<meta property="og:site_name" content="([^"]*)"/).length === 1,
);
check(
  "og:locale 唯一",
  one(home, /<meta property="og:locale" content="([^"]*)"/).length === 1,
);

const robotsRes = await fetch(`${BASE}/robots.txt`);
const robotsTxt = await robotsRes.text();
check(
  "robots.txt 返回 text/plain",
  robotsRes.status === 200 &&
    robotsRes.headers.get("content-type").includes("text/plain"),
);
check("robots.txt 开放抓取", /User-agent: \*\s*\nAllow: \//.test(robotsTxt));
check(
  "robots.txt 声明 sitemap",
  robotsTxt.includes(`Sitemap: ${ORIGIN}/sitemap.xml`),
);

const sitemapRes = await fetch(`${BASE}/sitemap.xml`);
const sitemap = await sitemapRes.text();
const locs = all(sitemap, /<loc>([^<]*)<\/loc>/g);
check(
  "sitemap.xml 返回 xml",
  sitemapRes.status === 200 &&
    sitemapRes.headers.get("content-type").includes("xml"),
);
check("sitemap 至少含四个主页面", locs.length >= 4, `${locs.length} 条`);
check(
  "sitemap URL 全为绝对地址",
  locs.every((u) => u.startsWith(`${ORIGIN}/`)),
);
check(
  "sitemap 含分类落地页",
  locs.some((u) => u.includes("?cat=")),
);
check("sitemap 无未转义 &", !/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(sitemap));

// X refuses the large card when the image is not close to 1.91:1.
const imgRes = await fetch(`${BASE}/og.jpg`);
const buf = Buffer.from(await imgRes.arrayBuffer());
let dims = "unknown";
for (let i = 2; i < buf.length;) {
  if (buf[i] !== 0xff) {
    i += 1;
    continue;
  }
  const marker = buf[i + 1];
  if (
    marker >= 0xc0 &&
    marker <= 0xcf &&
    ![0xc4, 0xc8, 0xcc].includes(marker)
  ) {
    dims = `${buf.readUInt16BE(i + 7)}x${buf.readUInt16BE(i + 5)}`;
    break;
  }
  i += 2 + buf.readUInt16BE(i + 2);
}
check("og.jpg 为 1200x630", imgRes.status === 200 && dims === "1200x630", dims);
check(
  "og.jpg 小于抓取器 600KB 上限",
  buf.length < 600 * 1024,
  `${Math.round(buf.length / 1024)}KB`,
);

// Crawlers that do not run JS must still receive the rendered song list.
const CRAWLERS = {
  Twitterbot: "Twitterbot/1.0",
  Googlebot:
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  Baiduspider:
    "Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)",
};
for (const [name, ua] of Object.entries(CRAWLERS)) {
  for (const path of ["/database", "/songs"]) {
    const html = await (
      await fetch(BASE + path, { headers: { "user-agent": ua } })
    ).text();
    const text = html
      .slice(html.indexOf("<body"))
      .replace(/<script[\s\S]*?<\/script>/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    check(
      `${name} 抓取 ${path} 得到 SSR 正文`,
      text.length > 1200 && html.includes('property="og:image"'),
      `正文 ${text.length} 字`,
    );
  }
}

console.log(`\n${passed.length} passed, ${failed.length} failed`);
if (failed.length) {
  console.log(failed.join("\n"));
  process.exit(1);
}
