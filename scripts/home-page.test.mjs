import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const homeSource = await readFile(
  new URL("../src/routes/index.tsx", import.meta.url),
  "utf8",
);

test("home placeholder keeps the construction title and shortcut buttons", () => {
  assert.match(homeSource, /主页建设中\.\.\./u);
  assert.match(homeSource, /虽然主页还没有内容，不过你也可以先试下/u);
  assert.match(
    homeSource,
    /<Link to="\/find">查找附近的舞萌<\/Link>/u,
  );
  assert.match(
    homeSource,
    /<Link to="\/random">歌曲随机器<\/Link>/u,
  );
});
