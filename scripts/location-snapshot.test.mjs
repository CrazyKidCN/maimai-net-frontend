import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  inferDistrictFromAddress,
  locationSnapshotSchema,
} from "../src/lib/locations/model.ts";

const snapshotPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/data/maidx-locations.snapshot.json",
);

async function loadStore(placeId) {
  const snapshot = locationSnapshotSchema.parse(
    JSON.parse(await readFile(snapshotPath, "utf8")),
  );
  const store = snapshot.locations.find((item) => item.placeId === placeId);
  assert.ok(store, `placeId ${placeId} must exist in the location snapshot`);
  return store;
}

function assertInBox(store, box) {
  assert.equal(typeof store.longitude, "number");
  assert.equal(typeof store.latitude, "number");
  assert.ok(
    store.longitude >= box.minLng && store.longitude <= box.maxLng,
    `${store.placeId} longitude ${store.longitude} is outside ${box.minLng}..${box.maxLng}`,
  );
  assert.ok(
    store.latitude >= box.minLat && store.latitude <= box.maxLat,
    `${store.placeId} latitude ${store.latitude} is outside ${box.minLat}..${box.maxLat}`,
  );
}

test("snapshot keeps placeId 5110 in 三灶/金湾 instead of Xiangzhou or 看星法律", async () => {
  const store = await loadStore("5110");
  assert.match(store.arcadeName, /金湾/u);
  assert.match(store.address, /金湾区三灶镇敏德巷/u);
  assert.equal(
    inferDistrictFromAddress(store.address, store.province),
    "金湾区",
  );
  assert.equal(store.district, "金湾区");
  assert.notEqual(store.district, "香洲区");
  assertInBox(store, {
    minLng: 113.3,
    maxLng: 113.45,
    minLat: 22.0,
    maxLat: 22.12,
  });
  assert.notEqual(store.longitude, 113.55295);
  assert.notEqual(store.latitude, 22.26243);
  assert.notEqual(store.longitude, 113.38015);
});

test("snapshot keeps Guangzhou stores in the address district instead of a namesake pin", async () => {
  const cases = [
    {
      placeId: "3470",
      district: "白云区",
      box: { minLng: 113.2, maxLng: 113.35, minLat: 23.14, maxLat: 23.25 },
      forbidden: { longitude: 113.259867, latitude: 23.088602 },
    },
    {
      placeId: "3693",
      district: "花都区",
      box: { minLng: 113.05, maxLng: 113.25, minLat: 23.3, maxLat: 23.45 },
      forbidden: { longitude: 113.26734, latitude: 23.12227 },
    },
    {
      placeId: "4552",
      district: "天河区",
      box: { minLng: 113.41, maxLng: 113.43, minLat: 23.11, maxLat: 23.13 },
      forbidden: { longitude: 113.422482, latitude: 22.518655 },
    },
    {
      placeId: "4973",
      district: "番禺区",
      box: { minLng: 113.37, maxLng: 113.41, minLat: 22.93, maxLat: 22.97 },
      forbidden: { longitude: 113.323897, latitude: 23.178478 },
    },
    {
      placeId: "5225",
      district: "海珠区",
      box: { minLng: 113.24, maxLng: 113.32, minLat: 23.06, maxLat: 23.11 },
      forbidden: { longitude: 113.321329, latitude: 23.134375 },
    },
  ];

  for (const item of cases) {
    const store = await loadStore(item.placeId);
    assert.equal(
      inferDistrictFromAddress(store.address, store.province),
      item.district,
    );
    assert.equal(store.district, item.district);
    assertInBox(store, item.box);
    assert.notEqual(store.longitude, item.forbidden.longitude);
    assert.notEqual(store.latitude, item.forbidden.latitude);
  }
});
