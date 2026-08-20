import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  haversineDistanceMeters,
  inferDistrictFromAddress,
  locationSnapshotSchema,
} from "../src/lib/locations/model.ts";

const snapshotPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/data/maidx-locations.snapshot.json",
);

test("snapshot keeps placeId 5110 in 金湾区 instead of the Xiangzhou namesake", async () => {
  const snapshot = locationSnapshotSchema.parse(
    JSON.parse(await readFile(snapshotPath, "utf8")),
  );
  const store = snapshot.locations.find((item) => item.placeId === "5110");
  assert.ok(store, "placeId 5110 must exist in the location snapshot");
  assert.match(store.arcadeName, /金湾/u);
  assert.match(store.address, /金湾区/u);
  assert.equal(
    inferDistrictFromAddress(store.address, store.province),
    "金湾区",
  );
  assert.equal(store.district, "金湾区");
  assert.notEqual(store.district, "香洲区");
  assert.equal(typeof store.longitude, "number");
  assert.equal(typeof store.latitude, "number");

  const xiangzhouGovernment = [113.55295, 22.26243];
  const jinwanReference = snapshot.locations.find(
    (item) => item.placeId === "1610",
  );
  assert.equal(jinwanReference?.district, "金湾区");
  const pin = [store.longitude, store.latitude];
  assert.equal(
    haversineDistanceMeters(pin, [
      jinwanReference.longitude,
      jinwanReference.latitude,
    ]) < haversineDistanceMeters(pin, xiangzhouGovernment),
    true,
  );
});
