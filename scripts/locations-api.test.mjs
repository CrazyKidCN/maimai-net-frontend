import assert from "node:assert/strict";
import test from "node:test";

import { getLocationResponse } from "../src/lib/locations/service.server.ts";
import { handleAmapServiceProxy } from "../src/lib/locations/amap-proxy.server.ts";
import { addressHash } from "../src/lib/locations/model.ts";

const raw = {
  id: "1",
  placeId: "place-1",
  province: "上海市",
  arcadeName: "测试店",
  address: "测试路 1 号",
};

const snapshotStore = {
  ...raw,
  addressHash: addressHash(raw.address),
  city: "上海市",
  adcode: "310000",
  citycode: "021",
  district: "黄浦区",
  matchLevel: "门牌号",
  longitude: 121.47,
  latitude: 31.23,
};

const snapshot = {
  snapshotAt: "2026-08-20T00:00:00.000Z",
  locations: [snapshotStore],
};

const noCache = async () => [];

test("valid live data merges snapshot coordinates and exposes uncached stores", async () => {
  const newStore = { ...raw, id: "2", placeId: "place-2", arcadeName: "新店" };
  const result = await getLocationResponse({
    snapshot,
    listCache: noCache,
    fetchImpl: async () => Response.json([raw, newStore]),
  });
  assert.equal(result.source, "live");
  assert.equal(result.locations[0].longitude, 121.47);
  assert.equal(result.locations[1].longitude, null);
});

test("changed address invalidates snapshot coordinates", async () => {
  const moved = { ...raw, address: "测试路 2 号" };
  const result = await getLocationResponse({
    snapshot,
    listCache: noCache,
    fetchImpl: async () => Response.json([moved]),
  });
  assert.equal(result.source, "live");
  assert.equal(result.locations[0].longitude, null);
});

for (const [name, fetchImpl] of [
  ["malformed", async () => Response.json({ locations: [] })],
  ["empty", async () => Response.json([])],
  ["upstream error", async () => new Response("no", { status: 503 })],
]) {
  test(`${name} live data falls back to snapshot`, async () => {
    const result = await getLocationResponse({
      snapshot,
      listCache: noCache,
      fetchImpl,
    });
    assert.equal(result.source, "snapshot");
    assert.deepEqual(result.locations, snapshot.locations);
  });
}

test("timeout falls back to snapshot", async () => {
  const result = await getLocationResponse({
    snapshot,
    timeoutMs: 5,
    listCache: noCache,
    fetchImpl: async (_url, init) =>
      await new Promise((_resolve, reject) => {
        const keepAlive = setTimeout(
          () => reject(new Error("test fetch did not abort")),
          100,
        );
        init.signal.addEventListener("abort", () => {
          clearTimeout(keepAlive);
          reject(init.signal.reason);
        });
      }),
  });
  assert.equal(result.source, "snapshot");
});

test("AMap proxy only forwards fixed service paths and never returns the security code", async () => {
  const securityCode = "server-only-test-code";
  let forwardedUrl = "";
  const response = await handleAmapServiceProxy(
    new Request("https://example.com/_AMapService/v3/ip?key=public"),
    {
      securityCode,
      fetchImpl: async (input) => {
        forwardedUrl = String(input);
        return Response.json({ echoed: String(input) });
      },
    },
  );
  assert.match(forwardedUrl, /^https:\/\/restapi\.amap\.com\/v3\/ip/u);
  assert.match(forwardedUrl, /jscode=server-only-test-code/u);
  assert.doesNotMatch(await response.text(), /server-only-test-code/u);

  const rejected = await handleAmapServiceProxy(
    new Request("https://example.com/_AMapService/https://evil.example"),
    { securityCode, fetchImpl: async () => Response.json({}) },
  );
  assert.equal(rejected.status, 404);
});
