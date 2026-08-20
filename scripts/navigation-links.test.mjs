import assert from "node:assert/strict";
import test from "node:test";

import { buildMapNavigationLinks } from "../src/lib/locations/navigation.ts";

const store = {
  id: "1",
  placeId: "1",
  province: "北京",
  arcadeName: "测试 门店",
  address: "北京市测试路 1 号",
  addressHash: "hash",
  city: "北京市",
  adcode: "110000",
  citycode: "010",
  district: null,
  matchLevel: "兴趣点",
  longitude: 116.4,
  latitude: 39.9,
};

test("navigation links preserve GCJ-02 coordinate order for all map clients", () => {
  const links = buildMapNavigationLinks(store, "tencent-browser-key");
  const amap = new URL(links.amap);
  assert.equal(amap.searchParams.get("to"), "116.4,39.9,测试 门店");
  assert.equal(amap.searchParams.get("callnative"), "1");
  assert.equal(amap.searchParams.get("coordinate"), "gaode");

  const baidu = new URL(links.baidu);
  assert.equal(baidu.protocol, "baidumap:");
  assert.equal(
    baidu.searchParams.get("destination"),
    "latlng:39.9,116.4|name:测试 门店",
  );
  assert.equal(baidu.searchParams.get("coord_type"), "gcj02");

  const tencent = new URL(links.tencent);
  assert.equal(tencent.searchParams.get("tocoord"), "39.9,116.4");
  assert.equal(tencent.searchParams.get("referer"), "tencent-browser-key");
});

test("Tencent navigation stays unavailable without its required browser key", () => {
  assert.equal(buildMapNavigationLinks(store).tencent, null);
});
