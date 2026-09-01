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

test("official tall gates and circular emblems are on disk", async () => {
  const { stat } = await import("node:fs/promises");
  const ids = ["blue", "white", "purple", "black", "yellow", "red"];
  for (const id of ids) {
    const gate = await stat(new URL(`../public/kaleidxscope/gates/${id}.png`, import.meta.url));
    const emblem = await stat(
      new URL(`../public/kaleidxscope/emblems/${id}.png`, import.meta.url),
    );
    assert.ok(gate.size > 80_000, `${id} gate too small`);
    assert.ok(emblem.size > 20_000, `${id} emblem too small`);
  }
});

test("layout uses tall contain-fit portals and mock class names", async () => {
  const css = await readFile(
    new URL("../src/styles.css", import.meta.url),
    "utf8",
  );
  assert.match(page, /className="feat-gate"/);
  assert.match(page, /className="dgate"/);
  assert.match(page, /openShort/);
  assert.match(page, /keyShort/);
  assert.match(css, /\.feat-gate\s*\{[^}]*object-fit:\s*contain/s);
  assert.match(css, /\.dgate\s*\{[^}]*object-fit:\s*contain/s);
  assert.match(css, /max-height:\s*176px/);
  assert.match(css, /height:\s*148px/);
  assert.doesNotMatch(page, /预览稿/);
});

test("page copy is Stage-1 only with CN LIFE-by-day", () => {
  assert.match(page, /万花筒攻略/);
  assert.match(page, /KALEIDXSCOPE/);
  assert.doesNotMatch(page, /预览稿/);
  assert.match(data, /第1～2曲通常随机，第3曲固定门曲/);
  assert.match(data, /day: 1, life: 1/);
  assert.match(data, /day: 21, life: 999/);
  assert.match(data, /MASTER 或以上/);
  assert.match(data, /EXPERT 或以上/);
  assert.match(data, /BASIC 或以上/);
  assert.doesNotMatch(data, /プリズムタワー|希望の扉|Xaleid/);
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
  const extras = new Set(["宙天", "Åntinomiε", "FLΛME/FRΦST"]);
  const expected = [
    ["果ての空、僕らが見た光。", "13+"],
    ["氷滅の135小節", "14+"],
    ["有明/Ariake", "14"],
    ["宙天", "14+"],
    ["Åntinomiε", "14+"],
    ["FLΛME/FRΦST", "14+"],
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
