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

test("region viewport keeps the first view and animates later region changes", () => {
  const cityWide = regionViewportKey({
    province: "广东",
    city: "广州",
    district: "",
  });
  const districtView = regionViewportKey({
    province: "广东",
    city: "广州",
    district: "天河区",
  });

  assert.equal(
    decideRegionViewport({
      mapReady: false,
      pointCount: 8,
      regionKey: cityWide,
      fittedRegionKey: null,
    }).action,
    "none",
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 0,
      regionKey: cityWide,
      fittedRegionKey: null,
    }),
    { action: "ack" },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 8,
      regionKey: cityWide,
      fittedRegionKey: null,
    }),
    { action: "ack" },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 8,
      regionKey: cityWide,
      fittedRegionKey: cityWide,
    }),
    { action: "none" },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 0,
      regionKey: districtView,
      fittedRegionKey: cityWide,
    }),
    { action: "none" },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: 3,
      regionKey: districtView,
      fittedRegionKey: cityWide,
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

  const cityWidePoints = storeMapPoints(
    filterStoresByRegion(snapshot.locations, {
      province: "广东",
      city,
    }),
  );
  const districtPoints = storeMapPoints(
    filterStoresByRegion(snapshot.locations, {
      province: "广东",
      city,
      district: "天河区",
    }),
  );
  const [hualiLng, hualiLat] = FINDER_DEFAULT_CENTER;
  const districtLats = districtPoints.map((point) => point.lnglat[1]);

  assert.ok(cityWidePoints.length > districtPoints.length);
  assert.ok(districtPoints.length > 1);
  assert.ok(Math.min(...cityWidePoints.map((point) => point.lnglat[0])) < hualiLng);
  assert.ok(Math.max(...cityWidePoints.map((point) => point.lnglat[0])) > hualiLng);
  assert.ok(Math.min(...districtLats) > hualiLat);
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: cityWidePoints.length,
      regionKey: regionViewportKey({ province: "广东", city, district: "" }),
      fittedRegionKey: null,
    }),
    { action: "ack" },
  );
  assert.deepEqual(
    decideRegionViewport({
      mapReady: true,
      pointCount: districtPoints.length,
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
