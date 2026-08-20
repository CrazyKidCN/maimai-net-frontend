import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  decideRegionViewport,
  regionViewportKey,
  shouldPanToSelectedStore,
  storeMapPoints,
} from "../src/lib/locations/map-viewport.ts";
import {
  FINDER_DEFAULT_CENTER,
  addressHash,
  citiesInProvince,
  filterStoresByRegion,
  resolveCitySelection,
} from "../src/lib/locations/model.ts";

const store = {
  id: "1",
  placeId: "gz-tianhe",
  province: "广东",
  arcadeName: "测试店",
  address: "广东省广州市天河区测试路 1 号",
  addressHash: addressHash("广东省广州市天河区测试路 1 号"),
  city: "广州市",
  adcode: "440106",
  citycode: "020",
  district: "天河区",
  matchLevel: "门牌号",
  longitude: 113.3,
  latitude: 23.1,
};

test("region viewport fits on first ready map and animates later region changes", () => {
  const guangzhou = regionViewportKey({
    province: "广东",
    city: "广州",
    district: "",
  });
  const tianhe = regionViewportKey({
    province: "广东",
    city: "广州",
    district: "天河区",
  });

  assert.equal(
    decideRegionViewport({
      mapReady: false,
      pointCount: 8,
      regionKey: guangzhou,
      fittedRegionKey: null,
    }).action,
    "none",
  );
  assert.equal(
    decideRegionViewport({
      mapReady: true,
      pointCount: 0,
      regionKey: guangzhou,
      fittedRegionKey: null,
    }).action,
    "none",
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 8,
      regionKey: guangzhou,
      fittedRegionKey: null,
    }),
    { action: "fit", immediately: true },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 8,
      regionKey: guangzhou,
      fittedRegionKey: guangzhou,
    }),
    { action: "none" },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 3,
      regionKey: tianhe,
      fittedRegionKey: guangzhou,
    }),
    { action: "fit", immediately: false },
  );
});

test("store selection pans only when the selected place actually changes", () => {
  assert.equal(shouldPanToSelectedStore("a", null), true);
  assert.equal(shouldPanToSelectedStore("a", "a"), false);
  assert.equal(shouldPanToSelectedStore("b", "a"), true);
  assert.equal(shouldPanToSelectedStore(null, "a"), false);
});

test("store map points drop records without a complete coordinate", () => {
  assert.deepEqual(
    storeMapPoints([
      store,
      { ...store, placeId: "pending", longitude: null, latitude: null },
    ]),
    [{ placeId: "gz-tianhe", lnglat: [113.3, 23.1] }],
  );
});

test("snapshot Guangzhou and Tianhe bounds leave the default Huali center", async () => {
  const snapshot = JSON.parse(
    await readFile(
      new URL("../src/data/maidx-locations.snapshot.json", import.meta.url),
      "utf8",
    ),
  );
  const city = resolveCitySelection(
    citiesInProvince(snapshot.locations, "广东"),
    "",
  );
  assert.equal(city, "广州");

  const guangzhou = storeMapPoints(
    filterStoresByRegion(snapshot.locations, {
      province: "广东",
      city,
    }),
  );
  const tianhe = storeMapPoints(
    filterStoresByRegion(snapshot.locations, {
      province: "广东",
      city,
      district: "天河区",
    }),
  );
  const [hualiLng, hualiLat] = FINDER_DEFAULT_CENTER;
  const tianheLats = tianhe.map((point) => point.lnglat[1]);

  assert.ok(guangzhou.length > tianhe.length);
  assert.ok(tianhe.length > 1);
  assert.ok(Math.min(...guangzhou.map((point) => point.lnglat[0])) < hualiLng);
  assert.ok(Math.max(...guangzhou.map((point) => point.lnglat[0])) > hualiLng);
  assert.ok(Math.min(...tianheLats) > hualiLat);
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: guangzhou.length,
      regionKey: regionViewportKey({ province: "广东", city, district: "" }),
      fittedRegionKey: null,
    }),
    { action: "fit", immediately: true },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: tianhe.length,
      regionKey: regionViewportKey({
        province: "广东",
        city,
        district: "天河区",
      }),
      fittedRegionKey: regionViewportKey({
        province: "广东",
        city,
        district: "",
      }),
    }),
    { action: "fit", immediately: false },
  );
});
