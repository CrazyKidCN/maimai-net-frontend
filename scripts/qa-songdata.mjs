/**
 * Post-update sanity check for the song database. Run it after replacing
 * src/data/maidata.json and public/covers/:
 *
 *   node scripts/qa-songdata.mjs
 *
 * No browser or server needed — it compares the dataset against the constants
 * in src/data/songs.ts that every filter, stat and page title is built from.
 * Those constants are hand-maintained, so a new version or category silently
 * loses its filter chip until someone adds it; this is what catches that.
 *
 * Exit code 1 means something must be fixed. Warnings alone exit 0 but still
 * need a human decision.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

const songs = JSON.parse(readFileSync(join(root, "src/data/maidata.json"), "utf8"));
const source = readFileSync(join(root, "src/data/songs.ts"), "utf8");

/** Reads a `export const NAME = [ "a", "b" ] as const;` string array. */
function constList(name) {
  const start = source.indexOf(`export const ${name} = [`);
  if (start < 0) throw new Error(`src/data/songs.ts 里找不到 ${name}`);
  const body = source.slice(start, source.indexOf("]", start));
  const items = [...body.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  if (items.length === 0) throw new Error(`${name} 解析结果为空，songs.ts 的写法可能变了`);
  return items;
}

/** Reads a quoted field off the DB_META object literal. */
function dbMeta(field) {
  const match = source.match(new RegExp(`${field}:\\s*"([^"]*)"`));
  if (!match) throw new Error(`DB_META 里找不到 ${field}`);
  return match[1];
}

const CATEGORIES = constList("CATEGORIES");
const VERSION_GROUPS = constList("VERSION_GROUPS");
const ALL_VERSIONS = constList("ALL_VERSIONS");
const ALL_LEVELS = constList("ALL_LEVELS");
const songTypeStart = source.indexOf("export type Song = {");
const DECLARED_FIELDS = [
  ...source
    .slice(songTypeStart, source.indexOf("};", songTypeStart))
    .matchAll(/^\s{2}(\w+)\??:/gm),
].map((m) => m[1]);
if (DECLARED_FIELDS.length === 0) {
  throw new Error("解析不出 Song 类型的字段，songs.ts 的写法可能变了");
}
const LATEST_VERSION_STAT = (source.match(/vers\["([^"]*)"\]/) ?? [])[1];

if (!Array.isArray(songs) || songs.length === 0) {
  fail("maidata.json 不是非空数组");
  console.error(errors.join("\n"));
  process.exit(1);
}

// 1. Fields the app cannot work without: the identity key, the cover path and
//    the two filter dimensions.
const REQUIRED = ["title", "category", "image_file", "version"];
const blank = (s, f) => typeof s[f] !== "string" || s[f].length === 0;
const incomplete = songs.filter((s) => REQUIRED.some((f) => blank(s, f)));
if (incomplete.length > 0) {
  fail(
    `${incomplete.length} 首缺少必填字段（${REQUIRED.join("/")}）：` +
      incomplete
        .slice(0, 5)
        .map((s) => `「${s.title || "?"}」缺 ${REQUIRED.filter((f) => blank(s, f)).join("/")}`)
        .join("；"),
  );
}
// Only cosmetic — the card just renders an empty artist line.
const noArtist = songs.filter((s) => blank(s, "artist"));
if (noArtist.length > 0) {
  warn(
    `${noArtist.length} 首上游没给 artist，卡片上会空一行：` +
      noArtist.slice(0, 5).map((s) => `「${s.title}」`).join("、"),
  );
}

// 2. Covers. A missing file silently falls back to a gradient placeholder.
const missingCovers = songs.filter(
  (s) => s.image_file && !existsSync(join(root, "public/covers", s.image_file)),
);
if (missingCovers.length > 0) {
  fail(
    `${missingCovers.length} 首的封面文件不存在于 public/covers：` +
      missingCovers.slice(0, 5).map((s) => `${s.title} → ${s.image_file}`).join("；") +
      (missingCovers.length > 5 ? " …" : ""),
  );
}

// 3. `title::image_file` is the song identity used by the draw pool and by the
//    exported pool JSON, so duplicates would make two songs share one state.
const seen = new Map();
for (const s of songs) {
  const key = `${s.title}::${s.image_file}`;
  seen.set(key, (seen.get(key) ?? 0) + 1);
}
const dupes = [...seen.entries()].filter(([, n]) => n > 1);
if (dupes.length > 0) {
  fail(`${dupes.length} 组 title::image_file 重复，抽选池的勾选状态会互相串：${dupes.slice(0, 3).map(([k]) => k).join("；")}`);
}

// 4. Constants that drive the filter chips.
const unknownCategories = [...new Set(songs.map((s) => s.category))].filter(
  (c) => !CATEGORIES.includes(c),
);
if (unknownCategories.length > 0) {
  fail(`出现了 CATEGORIES 里没有的分类，需要补进 src/data/songs.ts：${unknownCategories.join("、")}`);
}

const versions = [...new Set(songs.map((s) => s.version))];
const unknownVersions = versions.filter((v) => !ALL_VERSIONS.includes(v));
if (unknownVersions.length > 0) {
  fail(`出现了 ALL_VERSIONS 里没有的版本，随机抽歌页会筛不到：${unknownVersions.join("、")}`);
}
// VERSION_GROUPS is deliberately the short list on /songs, but every 舞萌DX
// generation belongs in it.
const missingGroups = versions.filter(
  (v) => v.startsWith("舞萌DX") && !VERSION_GROUPS.includes(v),
);
if (missingGroups.length > 0) {
  fail(`新的舞萌DX 版本要补进 VERSION_GROUPS，否则曲库页筛不到：${missingGroups.join("、")}`);
}

const levels = new Set();
for (const s of songs) {
  for (const [k, v] of Object.entries(s)) {
    if (/^(dx_)?lev_/.test(k) && v) levels.add(v);
  }
}
const unknownLevels = [...levels].filter((l) => !ALL_LEVELS.includes(l));
if (unknownLevels.length > 0) {
  fail(`出现了 ALL_LEVELS 里没有的等级：${unknownLevels.join("、")}`);
}

// 5. New columns in the upstream data are invisible until the type declares them.
const dataFields = new Set();
for (const s of songs) for (const k of Object.keys(s)) dataFields.add(k);
const undeclared = [...dataFields].filter((f) => !DECLARED_FIELDS.includes(f));
if (undeclared.length > 0) {
  warn(`数据里有 Song 类型未声明的字段，页面不会用到：${undeclared.join("、")}`);
}

// 6. The "20xx 新曲" stat pins one version name in two places.
if (LATEST_VERSION_STAT) {
  const n = songs.filter((s) => s.version === LATEST_VERSION_STAT).length;
  if (n === 0) {
    fail(
      `computeStats 里写死的「${LATEST_VERSION_STAT}」在数据里已经没有曲目了，` +
        "需要同时改 src/data/songs.ts 的 latestCount 和 database.tsx 的「新曲」标签",
    );
  }
}

// 7. 最近更新 assumes the newest songs sit at the end of the file.
const newestGroup = VERSION_GROUPS.find((v) => versions.includes(v));
const tail = songs.slice(-8);
if (newestGroup && !tail.every((s) => s.version === newestGroup)) {
  warn(
    `数据末尾 8 条不全是最新版本「${newestGroup}」，而「最近更新」栏目取的就是末尾 8 条` +
      `（实际：${[...new Set(tail.map((s) => s.version))].join("、")}）`,
  );
}

// 8. Metadata the pages, sitemap and structured data all read.
const version = dbMeta("version");
const updated = dbMeta("updated");
if (!/^\d{4}\.\d{2}\.\d{2}$/.test(updated)) {
  fail(`DB_META.updated 应形如 2026.08.05，当前是 ${updated}（sitemap 的 lastmod 依赖它）`);
} else {
  const [y, m, d] = updated.split(".");
  const expectedZh = `${Number(y)}年${Number(m)}月${Number(d)}日`;
  const updatedZh = dbMeta("updatedZh");
  if (updatedZh !== expectedZh) {
    fail(`DB_META.updatedZh 与 updated 不一致：${updatedZh} ≠ ${expectedZh}`);
  }
}

console.log(`曲目 ${songs.length} 首 · 数据版本 ${version} · 更新日 ${updated}`);
console.log(`分类 ${new Set(songs.map((s) => s.category)).size} 个 · 版本 ${versions.length} 个 · 等级 ${levels.size} 种`);
console.log(`最新版本 ${newestGroup ?? "?"}：${songs.filter((s) => s.version === newestGroup).length} 首`);
console.log(`封面齐全 ${songs.length - missingCovers.length}/${songs.length}`);
console.log("提醒：曲目数印在 public/og.jpg 上，变化后要重跑 node scripts/make-og-card.mjs");

if (warnings.length > 0) console.log(`\n${warnings.map((w) => `注意：${w}`).join("\n")}`);
if (errors.length > 0) {
  console.error(`\n${errors.map((e) => `错误：${e}`).join("\n")}`);
  process.exit(1);
}
console.log("\n检查通过");
