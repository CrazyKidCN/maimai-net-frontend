import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const finderSource = await readFile(
  new URL("../src/components/find/location-finder.tsx", import.meta.url),
  "utf8",
);
const mapSource = await readFile(
  new URL("../src/components/find/amap-map.tsx", import.meta.url),
  "utf8",
);

test("finder fetches store data with GET and does not persist or upload user coordinates", () => {
  assert.match(
    finderSource,
    /fetch\("\/api\/locations",\s*\{\s*method: "GET"/u,
  );
  assert.doesNotMatch(
    `${finderSource}\n${mapSource}`,
    /localStorage|sessionStorage|sendBeacon/u,
  );
  assert.doesNotMatch(finderSource, /body:\s*JSON\.stringify/u);
});
