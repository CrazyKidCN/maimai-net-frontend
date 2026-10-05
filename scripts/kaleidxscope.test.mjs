import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const header = await readFile(
  new URL("../src/components/site-header.tsx", import.meta.url),
  "utf8",
);
const footer = await readFile(
  new URL("../src/components/site-footer.tsx", import.meta.url),
  "utf8",
);
const nav = await readFile(
  new URL("../src/lib/site-nav.ts", import.meta.url),
  "utf8",
);
const data = await readFile(
  new URL("../src/data/kaleidxscope.ts", import.meta.url),
  "utf8",
);
const route = await readFile(
  new URL("../src/routes/kaleidxscope.tsx", import.meta.url),
  "utf8",
);
const page = await readFile(
  new URL("../src/components/kaleidxscope-page.tsx", import.meta.url),
  "utf8",
);
const maidata = JSON.parse(
  await readFile(new URL("../src/data/maidata.json", import.meta.url), "utf8"),
);
const titles = new Set(maidata.map((s) => s.title));

test("route and nav use /kaleidxscope and 万花筒攻略", () => {
  assert.match(route, /createFileRoute\("\/kaleidxscope"\)/);
  assert.match(nav, /to: "\/kaleidxscope"/);
  assert.match(nav, /label: "万花筒攻略"/);
  assert.match(header, /SITE_PAGES/);
  assert.match(footer, /SITE_PAGES/);
  assert.doesNotMatch(nav, /\/kaleidoscope/);
  assert.doesNotMatch(nav, /\/kaleid"/);
  assert.doesNotMatch(header, /万花筒(?!攻略)/u);
});

test("compact vector gates and capsule emblems are on disk", async () => {
  const { readFile, stat } = await import("node:fs/promises");
  const ids = ["blue", "white", "purple", "black", "yellow", "red", "prism", "error", "hope", "final"];
  for (const id of ids) {
    const gatePath = new URL(`../public/kaleidxscope/gates/${id}.png`, import.meta.url);
    const emblemPath = new URL(
      `../public/kaleidxscope/emblems/${id}.png`,
      import.meta.url,
    );
    const gate = await stat(gatePath);
    const emblem = await stat(emblemPath);
    assert.ok(gate.size > 20_000 && gate.size < 200_000, `${id} gate size ${gate.size}`);
    assert.ok(emblem.size > 8_000 && emblem.size < 160_000, `${id} emblem size ${emblem.size}`);
    const gh = await readFile(gatePath);
    const eh = await readFile(emblemPath);
    const gw = gh.readUInt32BE(16);
    const ght = gh.readUInt32BE(20);
    const ew = eh.readUInt32BE(16);
    const eht = eh.readUInt32BE(20);
    assert.equal(gw, 612, `${id} gate width`);
    assert.equal(ght, 656, `${id} gate height`);
    assert.equal(ew, 344, `${id} emblem width`);
    assert.equal(eht, 344, `${id} emblem height`);
  }
});

test("layout uses tall contain-fit portals and mock class names", async () => {
  const css = await readFile(
    new URL("../src/styles.css", import.meta.url),
    "utf8",
  );
  const modal = await readFile(
    new URL("../src/components/kaleidx-song-modal.tsx", import.meta.url),
    "utf8",
  );
  const pills = await readFile(
    new URL("../src/components/kaleidx-diff-pills.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /<img src=\{d\.emblem\}[^>]*className="swatch"/);
  assert.doesNotMatch(page, /<span[^>]*className="swatch"/);
  assert.match(css, /\.door-pill \.swatch\s*\{[^}]*width:\s*32px/s);
  assert.match(css, /\.door-pill \.swatch\s*\{[^}]*object-fit:\s*contain/s);
  assert.match(page, /className="feat-gate"/);
  assert.doesNotMatch(page, /className="dgate"/);
  assert.doesNotMatch(page, /dgate-wrap/);
  assert.doesNotMatch(page, /mas-pill/);
  assert.match(page, /KaleidDiffPills/);
  assert.match(page, /d-songrow/);
  assert.match(page, /openShort/);
  assert.match(page, /keyShort/);
  assert.match(page, /pill-when/);
  assert.match(page, /d\.timing/);
  assert.match(css, /\[data-door="prism"\]/);
  assert.match(css, /\[data-door="error"\]/);
  assert.match(css, /\[data-door="hope"\]/);
  assert.match(css, /\[data-door="final"\]/);
  assert.match(css, /\.pill-when/);
  assert.match(css, /\.feat-gate\s*\{[^}]*object-fit:\s*contain/s);
  assert.match(css, /max-height:\s*176px/);
  assert.doesNotMatch(css, /\.pool-tracks/);
  assert.doesNotMatch(css, /\.dgate\b/);
  assert.doesNotMatch(css, /dgate-wrap/);
  assert.doesNotMatch(css, /"gate body"/);
  assert.doesNotMatch(css, /mas-pill/);
  assert.match(pills, /DIFF_FULL/);
  assert.match(pills, /d\.label/);
  assert.match(modal, /KaleidDiffPills/);
  const lib = await readFile(
    new URL("../src/lib/kaleidxscope.ts", import.meta.url),
    "utf8",
  );
  assert.match(lib, /label: "BASIC"/);
  assert.match(lib, /label: "Re:MASTER"/);
  assert.doesNotMatch(page, /预览稿/);
});

test("page copy covers Stage-1 doors plus Prism Tower, CN LIFE-by-day", () => {
  assert.match(page, /万花筒攻略/);
  assert.match(page, /KALEIDXSCOPE/);
  assert.doesNotMatch(page, /预览稿/);
  assert.match(data, /第1～2曲通常随机，第3曲固定门曲/);
  assert.match(data, /day: 1, life: 1/);
  assert.match(data, /day: 21, life: 999/);
  assert.match(data, /MASTER 或以上/);
  assert.match(data, /EXPERT 或以上/);
  assert.match(data, /BASIC 或以上/);
  assert.match(data, /プリズムタワー/);
  assert.match(data, /マスターキー（万能钥匙）/);
  assert.match(data, /10月1号后/);
  assert.doesNotMatch(data, /10月4号后\(预计\)/);
  assert.match(data, /ヨミビトシラズ 不出现/);
  assert.doesNotMatch(data, /10月1日|10月4日/);
  assert.match(data, /希望の扉/);
  assert.match(data, /Xaleid◆scopiX/);
  assert.match(data, /AFTER PANDORA/);
  assert.match(page, /trackCount/);
  assert.match(page, /songLabel/);
  assert.match(page, /trackSongsOf/);
  assert.match(page, /jk-track/);
  assert.match(page, /keySongsUnderTrack1/);
  assert.match(page, /JacketGrid/);
  assert.doesNotMatch(page, /tracksUnderKeyPool/);
  assert.doesNotMatch(page, /pool-tracks/);
  assert.doesNotMatch(data, /不必把这些曲再当钥匙曲打一遍/);
  assert.doesNotMatch(data, /不是钥匙曲列表/);
  assert.doesNotMatch(page, /不必把这些曲再当钥匙曲打一遍/);
});

test("prism tower sits immediately after red; Stage 2–3 follow", () => {
  const ids = [...data.matchAll(/id: "(blue|white|purple|black|yellow|red|prism|error|hope|final)"/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(ids, [
    "blue",
    "white",
    "purple",
    "black",
    "yellow",
    "red",
    "prism",
    "error",
    "hope",
    "final",
  ]);
  assert.match(data, /pill: "棱镜塔"/);
  assert.match(data, /pill: "表门"/);
  assert.match(data, /pill: "希望之门"/);
  assert.match(data, /pill: "里门"/);
  assert.match(data, /timing: "10月1号后"/);
  assert.equal([...data.matchAll(/timing: "10月1号后"/g)].length, 3);
  assert.match(data, /doorSongId: 11818/);
  assert.match(data, /doorSongTitle: "World's end BLACKBOX"/);
  assert.match(data, /doorSongTitle: "Xaleid◆scopiX"/);
  assert.match(data, /doorSongTitle: "AFTER PANDORA"/);
  assert.match(data, /110112050904241903151605/);
  assert.match(data, /サイゴノキボウ ヲミツケテ/);
  assert.match(data, /国服没有 DX Pass/);
  assert.match(data, /国服无需 LINE ARG/);
  assert.match(data, /Critical Perfect/);
  assert.match(data, /Ref:rain \(for 7th Heaven\)/);
  assert.match(data, /不套用页顶通用表/);
  assert.match(data, /国服按国际服节奏放宽\(预计\)/);
  assert.doesNotMatch(data, /国服 LIFE 仍按页顶天数表放宽/);
  assert.match(data, /trackSongs:/);
  assert.match(data, /title: "プリズム△▽リズム"/);
  assert.match(data, /title: "Believe the Rainbow"/);
});

test("表门 places Perfect Challenge jackets under 第1曲, not under 获取钥匙", () => {
  const errorBlock = data.slice(
    data.indexOf('id: "error"'),
    data.indexOf('id: "hope"'),
  );
  const prismBlock = data.slice(
    data.indexOf('id: "prism"'),
    data.indexOf('id: "error"'),
  );
  const hopeBlock = data.slice(
    data.indexOf('id: "hope"'),
    data.indexOf('id: "final"'),
  );
  const finalBlock = data.slice(data.indexOf('id: "final"'));
  assert.match(errorBlock, /keySongsUnderTrack1: true/);
  assert.doesNotMatch(prismBlock, /keySongsUnderTrack1/);
  assert.doesNotMatch(hopeBlock, /keySongsUnderTrack1/);
  assert.doesNotMatch(finalBlock, /keySongsUnderTrack1/);
  assert.doesNotMatch(errorBlock, /第1曲从下列 Perfect Challenge 池随机/);
  assert.doesNotMatch(errorBlock, /tracksUnderKeyPool/);
  assert.match(
    errorBlock,
    /PRiSM／PRiSM PLUS Perfect Challenge 随机：184億回のマルチトニック、Deicide、雨露霜雪、Feel The Luv、忙シー日、Amereistr/,
  );
  assert.match(errorBlock, /title: "184億回のマルチトニック"/);
  assert.match(errorBlock, /title: "Deicide"/);
  assert.match(errorBlock, /已解禁的 KALEIDXSCOPE 门曲随机/);
  assert.match(errorBlock, /乱码曲（实为 Xaleid◆scopiX 前半）/);
  assert.match(page, /keySongsUnderTrack1/);
  assert.match(page, /track1Pool/);
  assert.doesNotMatch(page, /pool-tracks/);
});

test("black door uses 黒, yellow door uses U+212B", () => {
  assert.match(data, /title: "黒の扉"/);
  assert.match(data, /pill: "黒门"/);
  assert.doesNotMatch(data, /黑の扉|黑门/);
  const idx = data.indexOf("Åntinomiε");
  assert.notEqual(idx, -1);
  assert.equal(data.codePointAt(idx), 0x212b);
});

test("door songs resolve from maidata or verified extras, never invent MAS", () => {
  const extras = new Set([
    "宙天",
    "Åntinomiε",
    "FLΛME/FRΦST",
    "World's end BLACKBOX",
    "AFTER PANDORA",
    "Xaleid◆scopiX",
    "Ref:rain (for 7th Heaven)",
  ]);
  const expected = [
    ["果ての空、僕らが見た光。", "13+"],
    ["氷滅の135小節", "14+"],
    ["有明/Ariake", "14"],
    ["宙天", "14+"],
    ["Åntinomiε", "14+"],
    ["FLΛME/FRΦST", "14+"],
    ["World's end BLACKBOX", "14+"],
    ["AFTER PANDORA", "14"],
    ["Xaleid◆scopiX", "14+"],
    ["Ref:rain (for 7th Heaven)", "14"],
  ];
  for (const [title, mas] of expected) {
    if (extras.has(title)) {
      assert.match(
        data,
        new RegExp(`title: "${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`),
      );
      assert.match(data, new RegExp(`mas: "${mas.replace("+", "\\+")}"`));
      continue;
    }
    const song = maidata.find((s) => s.title === title);
    assert.ok(song, `missing maidata ${title}`);
    assert.equal(song.dx_lev_mas, mas, `${title} MAS`);
  }
});

test("key-song titles exist in maidata (extras excluded)", () => {
  const listed = [
    "封焔の135秒",
    "ここからはじまるプロローグ。 (Kanon Remix)",
    '≠彡"/了→',
    "ぼくたちいつでも　しゅわっしゅわ！",
    "好きな惣菜発表ドラゴン",
  ];
  for (const title of listed) {
    assert.ok(titles.has(title), title);
  }
  assert.ok(!titles.has("封焜の135秒"));
  assert.ok(!titles.has("好きな焼菜発表ドラゴン"));
});

test("kaleidx jackets are same-origin; extras are vendored on disk", async () => {
  const { readdir, stat } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");

  async function walk(dir) {
    const out = [];
    for (const ent of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, ent.name);
      if (ent.isDirectory()) out.push(...(await walk(p)));
      else if (/\.(ts|tsx|js|css|html)$/.test(ent.name)) out.push(p);
    }
    return out;
  }

  const srcRoot = fileURLToPath(new URL("../src", import.meta.url));
  for (const file of await walk(srcRoot)) {
    const src = await readFile(file, "utf8");
    assert.doesNotMatch(src, /assets2\.lxns\.net/, file);
    assert.doesNotMatch(src, /LXNS_JACKET/, file);
    assert.doesNotMatch(src, /diving-fish\.com\/(?:covers|maimai)/, file);
  }

  const jacket = await readFile(
    new URL("../src/components/kaleidx-jacket.tsx", import.meta.url),
    "utf8",
  );
  const lib = await readFile(
    new URL("../src/lib/kaleidxscope.ts", import.meta.url),
    "utf8",
  );
  assert.match(lib, /export function guideJacketSrc/);
  assert.match(lib, /\/covers\//);
  assert.match(lib, /\/kaleidxscope\/jackets\//);
  assert.match(jacket, /guideJacketSrc\(song\)/);
  assert.doesNotMatch(jacket, /https?:\/\//);
  assert.doesNotMatch(jacket, /lxns/i);
  assert.doesNotMatch(route, /assets2\.lxns\.net/);
  assert.doesNotMatch(route, /preconnect/);

  const extras = [
    [1753, "宙天"],
    [1809, "Åntinomiε"],
    [1814, "FLΛME/FRΦST"],
    [11818, "World's end BLACKBOX"],
    [1819, "AFTER PANDORA"],
    [11820, "Xaleid◆scopiX"],
    [11821, "Ref:rain (for 7th Heaven)"],
  ];
  for (const [id, title] of extras) {
    assert.match(
      data,
      new RegExp(`imageFile: "/kaleidxscope/jackets/${id}\\.png"`),
      title,
    );
    const jacketPath = new URL(
      `../public/kaleidxscope/jackets/${id}.png`,
      import.meta.url,
    );
    const st = await stat(jacketPath);
    assert.ok(st.size > 10_000, `${title} jacket size ${st.size}`);
    const buf = await readFile(jacketPath);
    assert.equal(buf.readUInt32BE(0), 0x89504e47, `${title} not png`);
  }

  const extraTitles = new Set(extras.map(([, title]) => title));
  const listed = new Set();
  for (const m of data.matchAll(/doorSongTitle:\s*"([^"]+)"/g)) {
    listed.add(m[1]);
  }
  for (const m of data.matchAll(
    /\{\s*id:\s*\d+,\s*title:\s*"((?:\\.|[^"\\])*)"/g,
  )) {
    listed.add(m[1].replaceAll('\\"', '"'));
  }
  for (const m of data.matchAll(/title:\s*'((?:\\.|[^'\\])*)'/g)) {
    listed.add(m[1]);
  }

  assert.ok(listed.size >= 80, `expected full jacket set, got ${listed.size}`);
  for (const title of listed) {
    if (extraTitles.has(title)) continue;
    const song = maidata.find((s) => s.title === title);
    assert.ok(song?.image_file, `no image_file for ${title}`);
  }
});
