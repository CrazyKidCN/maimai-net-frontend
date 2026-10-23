import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

import {
  getLocationCitiesResponse,
  getLocationDistrictsResponse,
  getLocationProvincesResponse,
  getLocationResponse,
} from "../src/lib/locations/service.server.ts";
import { handleAmapServiceProxy } from "../src/lib/locations/amap-proxy.server.ts";
import { handleLocationRegeo } from "../src/lib/locations/regeo.server.ts";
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
  const newStore = {
    ...raw,
    id: "2",
    placeId: "place-2",
    arcadeName: "新店",
    address: "上海市测试路 2 号",
  };
  const result = await getLocationResponse(
    { province: "上海市", city: "上海市" },
    {
      snapshot,
      listCache: noCache,
      fetchImpl: async () => Response.json([raw, newStore]),
    },
  );
  assert.equal(result.source, "live");
  assert.equal(result.locations[0].longitude, 121.47);
  assert.equal(result.locations[1].longitude, null);
});

test("changed address invalidates snapshot coordinates", async () => {
  const moved = { ...raw, address: "上海市测试路 2 号" };
  const result = await getLocationResponse(
    { province: "上海市", city: "上海市" },
    {
      snapshot,
      listCache: noCache,
      fetchImpl: async () => Response.json([moved]),
    },
  );
  assert.equal(result.source, "live");
  assert.equal(result.locations[0].longitude, null);
});

for (const [name, fetchImpl] of [
  ["malformed", async () => Response.json({ locations: [] })],
  ["empty", async () => Response.json([])],
  ["upstream error", async () => new Response("no", { status: 503 })],
]) {
  test(`${name} live data falls back to snapshot`, async () => {
    const result = await getLocationResponse(
      { province: "上海市", city: "上海市" },
      {
        snapshot,
        listCache: noCache,
        fetchImpl,
      },
    );
    assert.equal(result.source, "snapshot");
    assert.deepEqual(result.locations, snapshot.locations);
  });
}

test("timeout falls back to snapshot", async () => {
  const result = await getLocationResponse(
    { province: "上海市", city: "上海市" },
    {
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
    },
  );
  assert.equal(result.source, "snapshot");
});

test("location responses are restricted to the requested administrative region", async () => {
  const otherStore = {
    ...raw,
    id: "2",
    placeId: "place-2",
    province: "广东",
    address: "广东省广州市测试路 2 号",
  };
  const result = await getLocationResponse(
    { province: "上海市", city: "上海市" },
    {
      snapshot: {
        ...snapshot,
        locations: [
          snapshotStore,
          {
            ...snapshotStore,
            ...otherStore,
            addressHash: addressHash(otherStore.address),
            city: "广州市",
            adcode: "440100",
          },
        ],
      },
      listCache: noCache,
      fetchImpl: async () => Response.json([raw, otherStore]),
    },
  );
  assert.deepEqual(
    result.locations.map((store) => store.placeId),
    ["place-1"],
  );
});

test("administrative responses cascade and omit store details", async () => {
  const guangzhou = {
    ...raw,
    id: "2",
    placeId: "place-2",
    province: "广东",
    arcadeName: "广东店",
    address: "广东省广州市番禺区迎星东路 1 号",
  };
  const dependencies = {
    snapshot: {
      ...snapshot,
      locations: [
        snapshotStore,
        {
          ...snapshotStore,
          ...guangzhou,
          addressHash: addressHash(guangzhou.address),
          city: "广州市",
          adcode: "440100",
          district: "番禺区",
        },
      ],
    },
    listCache: noCache,
    fetchImpl: async () => Response.json([raw, guangzhou]),
  };
  const provinces = await getLocationProvincesResponse(dependencies);
  const cities = await getLocationCitiesResponse("广东", dependencies);
  const districts = await getLocationDistrictsResponse(
    { province: "广东", city: "广州" },
    dependencies,
  );

  assert.deepEqual(provinces.provinces, ["广东", "上海市"]);
  assert.deepEqual(cities.cities, [{ city: "广州", label: "广州市" }]);
  assert.deepEqual(districts.districts, ["番禺区"]);
  assert.doesNotMatch(
    JSON.stringify([provinces, cities, districts]),
    /测试店|测试路|121\.47/u,
  );
});

const AMAP_PROXY_SECRETS = {
  securityCode: "server-only-test-code",
  webServiceKey: "web-service-test-key",
};

test("AMap proxy only forwards fixed service paths and never returns the security code", async () => {
  const { securityCode, webServiceKey } = AMAP_PROXY_SECRETS;
  let forwardedUrl = "";
  const response = await handleAmapServiceProxy(
    new Request("https://example.com/_AMapService/v3/ip?key=public"),
    {
      securityCode,
      webServiceKey,
      fetchImpl: async (input) => {
        forwardedUrl = String(input);
        return Response.json({ echoed: String(input) });
      },
    },
  );
  assert.match(forwardedUrl, /^https:\/\/restapi\.amap\.com\/v3\/ip/u);
  assert.match(forwardedUrl, /jscode=server-only-test-code/u);
  const body = await response.text();
  assert.doesNotMatch(body, /server-only-test-code/u);
  assert.doesNotMatch(body, new RegExp(webServiceKey, "u"));

  const rejected = await handleAmapServiceProxy(
    new Request("https://example.com/_AMapService/https://evil.example"),
    {
      securityCode,
      webServiceKey,
      fetchImpl: async () => Response.json({}),
    },
  );
  assert.equal(rejected.status, 404);
});

test("AMap proxy rewrites restapi and webapi key to the Web Service key", async () => {
  const { securityCode, webServiceKey } = AMAP_PROXY_SECRETS;
  /** @type {string[]} */
  const forwardedUrls = [];

  const restapi = await handleAmapServiceProxy(
    new Request(
      "https://example.com/_AMapService/v3/ip?key=js-api-public-key&key=also-js&jscode=client-forged&city=440100",
    ),
    {
      securityCode,
      webServiceKey,
      fetchImpl: async (input) => {
        forwardedUrls.push(String(input));
        return Response.json({
          status: "1",
          info: "OK",
          infocode: "10000",
          key: webServiceKey,
          echoed: String(input),
        });
      },
    },
  );

  const restapiUpstream = new URL(forwardedUrls[0]);
  assert.equal(
    restapiUpstream.origin + restapiUpstream.pathname,
    "https://restapi.amap.com/v3/ip",
  );
  assert.equal(restapiUpstream.searchParams.get("key"), webServiceKey);
  assert.equal(restapiUpstream.searchParams.getAll("key").length, 1);
  assert.equal(restapiUpstream.searchParams.get("jscode"), securityCode);
  assert.equal(restapiUpstream.searchParams.getAll("jscode").length, 1);
  assert.equal(restapiUpstream.searchParams.get("city"), "440100");
  assert.doesNotMatch(
    forwardedUrls[0],
    /js-api-public-key|also-js|client-forged/u,
  );
  const restapiBody = await restapi.text();
  assert.doesNotMatch(restapiBody, new RegExp(webServiceKey, "u"));
  assert.doesNotMatch(restapiBody, /server-only-test-code/u);
  assert.match(restapiBody, /\[redacted\]/u);

  const webapi = await handleAmapServiceProxy(
    new Request(
      "https://example.com/_AMapService/v4/map/styles?key=js-api-public-key",
    ),
    {
      securityCode,
      webServiceKey,
      fetchImpl: async (input) => {
        forwardedUrls.push(String(input));
        return Response.json({ status: "1" });
      },
    },
  );
  const webapiUpstream = new URL(forwardedUrls[1]);
  assert.equal(
    webapiUpstream.origin + webapiUpstream.pathname,
    "https://webapi.amap.com/v4/map/styles",
  );
  assert.equal(webapiUpstream.searchParams.get("key"), webServiceKey);
  assert.equal(webapiUpstream.searchParams.get("jscode"), securityCode);
  assert.equal(webapi.status, 200);
});

test("AMap proxy forwards Referer for domain checks and does not leak cookies or jscode", async () => {
  const { securityCode, webServiceKey } = AMAP_PROXY_SECRETS;
  let forwardedUrl = "";
  /** @type {Headers | undefined} */
  let forwardedHeaders;
  const response = await handleAmapServiceProxy(
    new Request(
      "https://example.com/_AMapService/v3/ip?key=public&jscode=client-forged",
      {
        headers: {
          accept: "application/json",
          referer: "https://maimai-net.cn/find",
          origin: "https://maimai-net.cn",
          "user-agent": "Mozilla/5.0 test",
          cookie: "session=secret",
          authorization: "Bearer secret",
        },
      },
    ),
    {
      securityCode,
      webServiceKey,
      fetchImpl: async (input, init) => {
        forwardedUrl = String(input);
        forwardedHeaders = new Headers(init?.headers);
        return Response.json({
          status: "1",
          info: "OK",
          infocode: "10000",
        });
      },
    },
  );

  const upstream = new URL(forwardedUrl);
  assert.equal(upstream.origin + upstream.pathname, "https://restapi.amap.com/v3/ip");
  assert.equal(upstream.searchParams.get("key"), webServiceKey);
  assert.equal(upstream.searchParams.get("jscode"), securityCode);
  assert.equal(upstream.searchParams.getAll("jscode").length, 1);
  assert.ok(forwardedHeaders);
  assert.equal(forwardedHeaders.get("referer"), "https://maimai-net.cn/find");
  assert.equal(forwardedHeaders.get("origin"), "https://maimai-net.cn");
  assert.equal(forwardedHeaders.get("user-agent"), "Mozilla/5.0 test");
  assert.equal(forwardedHeaders.get("accept"), "application/json");
  assert.equal(forwardedHeaders.get("cookie"), null);
  assert.equal(forwardedHeaders.get("authorization"), null);
  assert.equal(forwardedHeaders.get("host"), null);
  assert.equal(response.status, 200);
  assert.doesNotMatch(await response.text(), /server-only-test-code/u);

  /** @type {Headers | undefined} */
  let headersWithoutReferer;
  await handleAmapServiceProxy(
    new Request("https://example.com/_AMapService/v3/ip?key=public"),
    {
      securityCode,
      webServiceKey,
      fetchImpl: async (_input, init) => {
        headersWithoutReferer = new Headers(init?.headers);
        return Response.json({
          status: "0",
          info: "INVALID_USER_DOMAIN",
          infocode: "10006",
        });
      },
    },
  );
  assert.equal(headersWithoutReferer?.get("referer"), null);
  assert.equal(headersWithoutReferer?.get("accept"), "application/json");
});

test("AMap proxy Referer survives Node fetch to an upstream socket", async () => {
  /** @type {http.IncomingHttpHeaders} */
  let received = {};
  const server = http.createServer((req, res) => {
    received = req.headers;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ status: "1", info: "OK", infocode: "10000" }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  try {
    const response = await handleAmapServiceProxy(
      new Request("https://example.com/_AMapService/v3/ip?key=public", {
        headers: {
          referer: "https://maimai-net.cn/find",
          origin: "https://maimai-net.cn",
          "user-agent": "Mozilla/5.0 test",
          cookie: "session=secret",
          authorization: "Bearer secret",
        },
      }),
      {
        securityCode: AMAP_PROXY_SECRETS.securityCode,
        webServiceKey: AMAP_PROXY_SECRETS.webServiceKey,
        fetchImpl: async (_input, init) =>
          fetch(`http://127.0.0.1:${address.port}/v3/ip`, init),
      },
    );
    assert.equal(response.status, 200);
    assert.equal(received.referer, "https://maimai-net.cn/find");
    assert.equal(received.origin, "https://maimai-net.cn");
    assert.equal(received["user-agent"], "Mozilla/5.0 test");
    assert.equal(received.cookie, undefined);
    assert.equal(received.authorization, undefined);
    const body = await response.json();
    assert.equal(body.infocode, "10000");
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("location regeo uses the web service key and returns only 省市区", async () => {
  const secret = "web-service-test-key";
  let forwardedUrl = "";
  const response = await handleLocationRegeo(
    new Request(
      "https://example.com/api/location-regeo?longitude=113.384&latitude=22.937",
    ),
    {
      webServiceKey: secret,
      fetchImpl: async (input) => {
        forwardedUrl = String(input);
        return Response.json({
          status: "1",
          info: "OK",
          regeocode: {
            formatted_address: "广东省广州市番禺区南村镇",
            addressComponent: {
              province: "广东省",
              city: "广州市",
              district: "番禺区",
              adcode: "440113",
            },
          },
        });
      },
    },
  );
  const upstream = new URL(forwardedUrl);
  assert.equal(upstream.origin + upstream.pathname, "https://restapi.amap.com/v3/geocode/regeo");
  assert.equal(upstream.searchParams.get("location"), "113.384,22.937");
  assert.equal(upstream.searchParams.get("key"), secret);
  assert.equal(upstream.searchParams.get("extensions"), "base");
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.deepEqual(
    {
      province: body.province,
      city: body.city,
      district: body.district,
    },
    { province: "广东省", city: "广州市", district: "番禺区" },
  );
  assert.doesNotMatch(JSON.stringify(body), new RegExp(secret, "u"));

  const missingKey = await handleLocationRegeo(
    new Request(
      "https://example.com/api/location-regeo?longitude=113.384&latitude=22.937",
    ),
    {
      webServiceKey: "",
      fetchImpl: async () => {
        throw new Error("must not call AMap without a key");
      },
    },
  );
  assert.equal(missingKey.status, 200);
  assert.deepEqual(await missingKey.json(), {
    province: null,
    city: null,
    district: null,
  });

  const invalid = await handleLocationRegeo(
    new Request("https://example.com/api/location-regeo?longitude=113.384"),
    { webServiceKey: secret, fetchImpl: async () => Response.json({}) },
  );
  assert.equal(invalid.status, 400);
  assert.doesNotMatch(await invalid.text(), new RegExp(secret, "u"));

  const failedUpstream = await handleLocationRegeo(
    new Request(
      "https://example.com/api/location-regeo?longitude=113.384&latitude=22.937",
    ),
    {
      webServiceKey: secret,
      fetchImpl: async () =>
        Response.json({
          status: "0",
          info: "INVALID_USER_KEY",
          infocode: "10001",
          key: secret,
        }),
    },
  );
  assert.equal(failedUpstream.status, 200);
  const failedBody = await failedUpstream.text();
  assert.doesNotMatch(failedBody, new RegExp(secret, "u"));
  assert.doesNotMatch(failedBody, /INVALID_USER_KEY/u);
});
