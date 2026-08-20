import assert from "node:assert/strict";
import test from "node:test";

import { geocodeWahlapLocation, mapWithConcurrency } from "./amap-geocoder.mjs";

const location = {
  province: "广东",
  address: "广州市天河区测试路1号",
};

test("geocoder normalizes AMap response and keeps the key out of errors", async () => {
  const secret = "web-service-secret";
  const result = await geocodeWahlapLocation(location, {
    key: secret,
    fetchImpl: async (url) => {
      assert.equal(url.searchParams.get("key"), secret);
      return new Response(
        JSON.stringify({
          status: "1",
          geocodes: [
            {
              province: "广东省",
              city: "广州市",
              citycode: "020",
              district: "天河区",
              adcode: "440106",
              location: "113.300001,23.100001",
              level: "门牌号",
            },
          ],
        }),
      );
    },
  });
  assert.equal(result.city, "广州市");
  assert.equal(result.longitude, 113.300001);

  await assert.rejects(
    geocodeWahlapLocation(location, {
      key: secret,
      fetchImpl: async () => new Response("no", { status: 500 }),
    }),
    (error) => error instanceof Error && !error.message.includes(secret),
  );
});

test("geocoder falls back to province for municipality-style empty city arrays", async () => {
  const result = await geocodeWahlapLocation(
    { ...location, province: "上海" },
    {
      key: "test",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            status: "1",
            geocodes: [
              {
                province: "上海市",
                city: [],
                citycode: "021",
                district: "黄浦区",
                adcode: "310101",
                location: "121.473701,31.230416",
                level: "兴趣点",
              },
            ],
          }),
        ),
    },
  );
  assert.equal(result.city, "上海市");
});

test("geocoder rejects a coordinate resolved into another province", async () => {
  await assert.rejects(
    geocodeWahlapLocation(location, {
      key: "test",
      fetchImpl: async () =>
        Response.json({
          status: "1",
          geocodes: [
            {
              province: "湖南省",
              city: "娄底市",
              district: "娄星区",
              adcode: "431302",
              location: "112.006618,27.727813",
            },
          ],
        }),
    }),
    /different province/u,
  );
});

test("concurrency mapper preserves input order", async () => {
  const result = await mapWithConcurrency([3, 1, 2], 2, async (value) => {
    await new Promise((resolve) => setTimeout(resolve, value));
    return value * 2;
  });
  assert.deepEqual(result, [6, 2, 4]);
});
