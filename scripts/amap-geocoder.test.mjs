import assert from "node:assert/strict";
import test from "node:test";

import {
  geocodeAddressQuery,
  geocodeWahlapLocation,
  mapWithConcurrency,
} from "./amap-geocoder.mjs";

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
  assert.equal(result.source, "address");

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
    { province: "上海", address: "上海市黄浦区测试路1号" },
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

test("geocoder prefers a same-province POI match for the shop name", async () => {
  const result = await geocodeWahlapLocation(
    {
      ...location,
      arcadeName: "城市英雄广州番禺K11店",
      address: "广州市番禺区测试路1号",
    },
    {
      key: "test",
      fetchImpl: async (url) => {
        assert.equal(url.pathname.endsWith("/v3/place/text"), true);
        assert.equal(url.searchParams.get("keywords"), "城市英雄广州番禺K11店");
        assert.equal(url.searchParams.get("city"), "广州");
        return Response.json({
          status: "1",
          pois: [
            {
              name: "城市英雄(K11 Select店)",
              pname: "广东省",
              cityname: "广州市",
              adname: "番禺区",
              location: "113.331817,22.992772",
            },
          ],
        });
      },
    },
  );
  assert.equal(result.longitude, 113.331817);
  assert.equal(result.latitude, 22.992772);
  assert.equal(result.matchLevel, "兴趣点");
  assert.equal(result.district, "番禺区");
  assert.equal(result.source, "poi");
});

test("geocoder falls back to address geocoding when POI search misses", async () => {
  const urls = [];
  const result = await geocodeWahlapLocation(
    { ...location, arcadeName: "没有这家店" },
    {
      key: "test",
      fetchImpl: async (url) => {
        urls.push(url.pathname);
        if (url.pathname.endsWith("/v3/place/text")) {
          return Response.json({ status: "1", pois: [] });
        }
        return Response.json({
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
        });
      },
    },
  );
  assert.deepEqual(
    urls.map((path) => path.slice(path.lastIndexOf("/v3"))),
    ["/v3/place/text", "/v3/place/text", "/v3/geocode/geo"],
  );
  assert.equal(result.longitude, 113.300001);
  assert.equal(result.matchLevel, "门牌号");
  assert.equal(result.source, "address");
});

test("geocoder skips a POI resolved into another province", async () => {
  const result = await geocodeWahlapLocation(
    { ...location, arcadeName: "测试店" },
    {
      key: "test",
      fetchImpl: async (url) => {
        if (url.pathname.endsWith("/v3/place/text")) {
          return Response.json({
            status: "1",
            pois: [
              {
                name: "测试店",
                pname: "湖南省",
                cityname: "娄底市",
                adname: "娄星区",
                adcode: "431302",
                location: "112.006618,27.727813",
              },
            ],
          });
        }
        return Response.json({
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
        });
      },
    },
  );
  assert.equal(result.longitude, 113.300001);
  assert.equal(result.city, "广州市");
});

test("geocoder retries AMap QPS errors before succeeding", async () => {
  let calls = 0;
  const result = await geocodeWahlapLocation(
    { province: "广东", address: "广州市天河区测试1号" },
    {
      key: "test",
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return Response.json({
            status: "0",
            infocode: "10021",
            info: "CUQPS_HAS_EXCEEDED_THE_LIMIT",
          });
        }
        return Response.json({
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
        });
      },
    },
  );
  assert.equal(calls, 2);
  assert.equal(result.source, "address");
  assert.equal(result.longitude, 113.300001);
});

test("concurrency mapper preserves input order", async () => {
  const result = await mapWithConcurrency([3, 1, 2], 2, async (value) => {
    await new Promise((resolve) => setTimeout(resolve, value));
    return value * 2;
  });
  assert.deepEqual(result, [6, 2, 4]);
});

test("address geocode keeps coordinates and the address district when AMap renamed it", async () => {
  const result = await geocodeWahlapLocation(
    { province: "浙江", address: "浙江省杭州市下城区新天地购物中心五楼" },
    {
      key: "test",
      fetchImpl: async (url) => {
        assert.equal(url.pathname.endsWith("/v3/geocode/geo"), true);
        return Response.json({
          status: "1",
          geocodes: [
            {
              province: "浙江省",
              city: "杭州市",
              district: "拱墅区",
              adcode: "330105",
              location: "120.179274,30.322602",
              level: "兴趣点",
            },
          ],
        });
      },
    },
  );
  assert.equal(result.source, "address");
  assert.equal(result.district, "下城区");
  assert.equal(result.longitude, 120.179274);
});

const jinwanStore = {
  placeId: "5110",
  province: "广东",
  arcadeName: "星律StellaMellowdy珠海金湾店",
  address: "广东省珠海市金湾区三灶镇敏德巷9号商铺",
};

const xiangzhouPoi = {
  name: "星律StellaMellowdy珠海店",
  pname: "广东省",
  cityname: "珠海市",
  adname: "香洲区",
  adcode: "440402",
  location: "113.55295,22.26243",
};

const jinwanPoi = {
  name: "星律StellaMellowdy珠海金湾店",
  pname: "广东省",
  cityname: "珠海市",
  adname: "金湾区",
  adcode: "440404",
  location: "113.36012,22.11501",
};

const jinwanGeocode = {
  province: "广东省",
  city: "珠海市",
  citycode: "0756",
  district: "金湾区",
  adcode: "440404",
  location: "113.34988,22.0515",
  level: "门牌号",
};

test("geocoder skips a same-city POI in the wrong district for placeId 5110", async () => {
  const cities = [];
  const result = await geocodeWahlapLocation(jinwanStore, {
    key: "test",
    fetchImpl: async (url) => {
      if (url.pathname.endsWith("/v3/place/text")) {
        cities.push(url.searchParams.get("city"));
        if (url.searchParams.get("city") === "金湾区") {
          return Response.json({ status: "1", pois: [] });
        }
        return Response.json({ status: "1", pois: [xiangzhouPoi] });
      }
      return Response.json({ status: "1", geocodes: [jinwanGeocode] });
    },
  });
  assert.deepEqual(cities, ["珠海", "金湾区", "金湾区"]);
  assert.equal(result.source, "address");
  assert.equal(result.district, "金湾区");
  assert.equal(result.longitude, 113.34988);
  assert.equal(result.latitude, 22.0515);
});

test("geocoder keeps a Jinwan POI when a Xiangzhou namesake is ranked first", async () => {
  const result = await geocodeWahlapLocation(jinwanStore, {
    key: "test",
    fetchImpl: async (url) => {
      assert.equal(url.searchParams.get("city"), "珠海");
      return Response.json({
        status: "1",
        pois: [xiangzhouPoi, jinwanPoi],
      });
    },
  });
  assert.equal(result.source, "poi");
  assert.equal(result.district, "金湾区");
  assert.equal(result.longitude, 113.36012);
  assert.equal(result.latitude, 22.11501);
});

test("geocoder retries POI search constrained to the address district", async () => {
  const cities = [];
  const result = await geocodeWahlapLocation(jinwanStore, {
    key: "test",
    fetchImpl: async (url) => {
      assert.equal(url.pathname.endsWith("/v3/place/text"), true);
      cities.push(url.searchParams.get("city"));
      if (url.searchParams.get("city") === "金湾区") {
        return Response.json({ status: "1", pois: [jinwanPoi] });
      }
      return Response.json({ status: "1", pois: [xiangzhouPoi] });
    },
  });
  assert.deepEqual(cities, ["珠海", "金湾区"]);
  assert.equal(result.source, "poi");
  assert.equal(result.district, "金湾区");
  assert.equal(result.longitude, 113.36012);
});

test("geocoder rejects 星-fuzzy law firms and uses 敏德巷 in 金湾区", async () => {
  const queries = [];
  const result = await geocodeWahlapLocation(jinwanStore, {
    key: "test",
    fetchImpl: async (url) => {
      if (url.pathname.endsWith("/v3/place/text")) {
        queries.push({
          city: url.searchParams.get("city"),
          keywords: url.searchParams.get("keywords"),
        });
        const keywords = url.searchParams.get("keywords");
        if (keywords?.includes("敏德巷")) {
          return Response.json({
            status: "1",
            pois: [
              {
                name: "浴室BathRoom酒吧",
                pname: "广东省",
                cityname: "珠海市",
                adname: "金湾区",
                adcode: "440404",
                location: "113.395225,22.043275",
              },
            ],
          });
        }
        return Response.json({
          status: "1",
          pois: [
            {
              name: "广东星石海律师事务所",
              pname: "广东省",
              cityname: "珠海市",
              adname: "香洲区",
              adcode: "440402",
              location: "113.55295,22.26243",
            },
            {
              name: "看星法律",
              pname: "广东省",
              cityname: "珠海市",
              adname: "金湾区",
              adcode: "440404",
              location: "113.38015,22.016344",
            },
          ],
        });
      }
      throw new Error("address geocode should not run when 敏德巷 hits");
    },
  });
  assert.deepEqual(queries.at(-1), { city: "金湾区", keywords: "敏德巷" });
  assert.equal(result.source, "poi");
  assert.equal(result.district, "金湾区");
  assert.equal(result.longitude, 113.395225);
  assert.equal(result.latitude, 22.043275);
});

test("geocode address query uses 省 and does not prefix 广东 onto 广州市", () => {
  assert.equal(
    geocodeAddressQuery({
      province: "广东",
      address: "广州市番禺区东方白云花园56号铺",
    }),
    "广东省广州市番禺区东方白云花园56号铺",
  );
  assert.equal(
    geocodeAddressQuery({
      province: "广东",
      address: "广东省珠海市金湾区三灶镇敏德巷9号商铺",
    }),
    "广东省珠海市金湾区三灶镇敏德巷9号商铺",
  );
  assert.equal(
    geocodeAddressQuery({
      province: "广东",
      address: "广东省广州天河区中山大道1116号",
    }),
    "广东省广州天河区中山大道1116号",
  );
});

test("geocoder searches 广州 not 广东 when the address omits 市", async () => {
  const cities = [];
  const result = await geocodeWahlapLocation(
    {
      placeId: "4552",
      province: "广东",
      arcadeName: "宝贝王广州天河欢乐颂店",
      address: "广东省广州天河区中山大道1116号欢乐颂三楼宝贝王乐园",
    },
    {
      key: "test",
      fetchImpl: async (url) => {
        if (url.pathname.endsWith("/v3/place/text")) {
          cities.push(url.searchParams.get("city"));
          return Response.json({
            status: "1",
            pois: [
              {
                name: "宝贝王乐园",
                pname: "广东省",
                cityname: "广州市",
                adname: "天河区",
                adcode: "440106",
                location: "113.420525,23.115825",
              },
            ],
          });
        }
        throw new Error("address geocode should not run");
      },
    },
  );
  assert.deepEqual(cities, ["广州"]);
  assert.equal(result.source, "poi");
  assert.equal(result.district, "天河区");
  assert.equal(result.longitude, 113.420525);
});

test("geocoder uses 东方白云花园 in 番禺区 instead of a 白云 区县 pin", async () => {
  const queries = [];
  const result = await geocodeWahlapLocation(
    {
      placeId: "4973",
      province: "广东",
      arcadeName: "星界玩家广州番禺白云花园店",
      address: "广州市番禺区东方白云花园56号铺",
    },
    {
      key: "test",
      fetchImpl: async (url) => {
        if (url.pathname.endsWith("/v3/place/text")) {
          queries.push({
            city: url.searchParams.get("city"),
            keywords: url.searchParams.get("keywords"),
          });
          const keywords = url.searchParams.get("keywords");
          if (keywords?.includes("东方白云花园")) {
            return Response.json({
              status: "1",
              pois: [
                {
                  name: "东方白云花园",
                  pname: "广东省",
                  cityname: "广州市",
                  adname: "番禺区",
                  adcode: "440113",
                  location: "113.389467,22.948761",
                },
              ],
            });
          }
          return Response.json({
            status: "1",
            pois: [
              {
                name: "白云家园",
                pname: "广东省",
                cityname: "广州市",
                adname: "白云区",
                adcode: "440111",
                location: "113.323897,23.178478",
              },
            ],
          });
        }
        throw new Error("address geocode should not run when 东方白云花园 hits");
      },
    },
  );
  assert.deepEqual(queries.at(-1), {
    city: "番禺区",
    keywords: "东方白云花园",
  });
  assert.equal(result.source, "poi");
  assert.equal(result.district, "番禺区");
  assert.equal(result.longitude, 113.389467);
  assert.equal(result.latitude, 22.948761);
});

test("geocoder rejects a county-level pin in the wrong district", async () => {
  await assert.rejects(
    geocodeWahlapLocation(
      { province: "广东", address: "广州市番禺区市桥测试1号" },
      {
        key: "test",
        fetchImpl: async (url) => {
          assert.equal(url.pathname.endsWith("/v3/geocode/geo"), true);
          assert.equal(
            url.searchParams.get("address"),
            "广东省广州市番禺区市桥测试1号",
          );
          return Response.json({
            status: "1",
            geocodes: [
              {
                province: "广东省",
                city: "广州市",
                district: "白云区",
                adcode: "440111",
                location: "113.2732,23.157159",
                level: "区县",
              },
            ],
          });
        },
      },
    ),
    /different district/u,
  );
});
