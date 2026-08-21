import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const navSource = await readFile(
  new URL("../src/components/find/navigation-menu.tsx", import.meta.url),
  "utf8",
);

const DISCLAIMER =
  /\* 坐标由高德地图根据华立维护的文字地址自动生成,\s*仅供参考,\s*请在出发前仔细校验真实位置。/u;

test("expanded navigation menu shows the coordinate disclaimer before map icons", () => {
  const summaryIndex = navSource.indexOf("去导航");
  const disclaimerIndex = navSource.search(DISCLAIMER);
  const gridIndex = navSource.indexOf('aria-label="选择地图应用"');

  assert.notEqual(summaryIndex, -1);
  assert.notEqual(disclaimerIndex, -1);
  assert.notEqual(gridIndex, -1);
  assert.ok(disclaimerIndex > summaryIndex);
  assert.ok(gridIndex > disclaimerIndex);
  assert.match(navSource, DISCLAIMER);
  assert.match(navSource, /\* 坐标由高德地图根据华立维护的文字地址自动生成/u);

  const disclaimerBlock = navSource.slice(
    disclaimerIndex - 200,
    disclaimerIndex,
  );
  assert.match(disclaimerBlock, /text-pink-deep/u);
  assert.match(disclaimerBlock, /font-bold/u);
  assert.match(disclaimerBlock, /break-words/u);
});
