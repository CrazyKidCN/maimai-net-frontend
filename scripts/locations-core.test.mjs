import assert from "node:assert/strict";
import test from "node:test";

import {
  FINDER_DEFAULT_CENTER,
  FINDER_DEFAULT_REGION,
  FINDER_DEFAULT_ZOOM,
  FINDER_LOCATION_RADIUS_METERS,
  addressHash,
  canAttemptGeocode,
  citiesInProvince,
  districtsInCity,
  filterStoresByRegion,
  formatDistance,
  inferCityFromAddress,
  inferDistrictFromAddress,
  inferSearchCityFromAddress,
  mergeLiveLocations,
  geocodeContradictsAddress,
  alignGeocodeWithAddress,
  poiNameAgreesWithArcade,
  streetTokenFromAddress,
  brandTokensFromArcade,
  shouldRefreshGeocode,
  normalizeCityName,
  orderStores,
  provincesFromStores,
  preferGpsDetectedRegion,
  resolveCitySelection,
  resolveDetectedRegion,
  resolveLocateDetectedRegion,
  regionAfterLocate,
  resolveRegionFromLists,
  detectedRegionFromAmapResult,
  detectedRegionFromFormattedAddress,
  detectedRegionFromGeocoderCallback,
  listLocationCities,
  canonicalStoreCity,
  parseAmapPosition,
  provinceFromAdcode,
  reverseGeocodeViaServer,
  locationRegeoUrl,
  shouldReverseGeocode,
  syncFinderCityAfterLocate,
  wahlapLocationsSchema,
} from "../src/lib/locations/model.ts";
import { readFile } from "node:fs/promises";

const raw = {
  id: "1",
  placeId: "1001",
  province: "广东",
  arcadeName: "测试店",
  address: "广东省广州市测试路 1 号",
};

const enriched = {
  ...raw,
  addressHash: addressHash(raw.address),
  city: "广州市",
  adcode: "440100",
  citycode: "020",
  district: "天河区",
  matchLevel: "门牌号",
  longitude: 113.3,
  latitude: 23.1,
};

test("Wahlap validation rejects empty and incomplete payloads", () => {
  assert.equal(wahlapLocationsSchema.safeParse([]).success, false);
  assert.equal(
    wahlapLocationsSchema.safeParse([{ ...raw, address: "" }]).success,
    false,
  );
  assert.equal(wahlapLocationsSchema.safeParse([raw]).success, true);
});

test("address hash normalizes Unicode width and whitespace", () => {
  assert.equal(addressHash("Ａ路   1号"), addressHash("A路 1号"));
  assert.notEqual(addressHash("A路 1号"), addressHash("A路 2号"));
});

test("city names normalize common administrative suffixes", () => {
  assert.equal(normalizeCityName("广州市"), "广州");
  assert.equal(normalizeCityName("恩施土家族苗族自治州"), "恩施土家族苗族");
  assert.equal(normalizeCityName("内蒙古自治区"), "内蒙古自治区");
});

test("uncached addresses retain an inferred city without inventing coordinates", () => {
  assert.equal(
    inferCityFromAddress("河南省邓州市湍北天基茂业商业4号楼", "河南"),
    "邓州市",
  );
  assert.equal(
    inferCityFromAddress("新疆昌吉回族自治州昌吉市延安北路198号", "新疆"),
    "昌吉回族自治州",
  );
  assert.equal(inferCityFromAddress("北京市朝阳区测试路1号", "北京"), "北京市");
  assert.equal(
    inferDistrictFromAddress("广东省珠海市金湾区三灶镇敏德巷9号商铺", "广东"),
    "金湾区",
  );
  assert.equal(
    inferDistrictFromAddress("广东省广州市天河区天河路208号", "广东"),
    "天河区",
  );
  assert.equal(
    inferCityFromAddress(
      "广东省广州天河区中山大道1116号欢乐颂三楼宝贝王乐园",
      "广东",
    ),
    null,
  );
  assert.equal(
    inferSearchCityFromAddress(
      "广东省广州天河区中山大道1116号欢乐颂三楼宝贝王乐园",
      "广东",
    ),
    "广州市",
  );
  assert.equal(
    inferCityFromAddress(
      "中国广东省深圳市光明区公明街道公明办事处公明镇长春南路西1号百佳华3楼",
      "广东",
    ),
    "深圳市",
  );
  assert.equal(
    inferCityFromAddress("广东佛山顺德区大信新都汇3楼城市英雄", "广东"),
    null,
  );
  assert.equal(
    inferSearchCityFromAddress("广东佛山顺德区大信新都汇3楼城市英雄", "广东"),
    "佛山市",
  );
  assert.equal(
    inferDistrictFromAddress(
      "广东省广州天河区中山大道1116号欢乐颂三楼宝贝王乐园",
      "广东",
    ),
    "天河区",
  );
  assert.equal(
    inferDistrictFromAddress("北京市朝阳区测试路1号", "北京"),
    "朝阳区",
  );
  assert.equal(
    inferDistrictFromAddress("河南省邓州市湍北天基茂业商业4号楼", "河南"),
    null,
  );
  assert.equal(
    inferDistrictFromAddress(
      "黑龙江省哈尔滨香坊区衡山路17号万达广场",
      "黑龙江",
    ),
    "香坊区",
  );
  assert.equal(
    inferDistrictFromAddress(
      "江西省赣州市章贡区红旗大道33号步步高新天地",
      "江西",
    ),
    "章贡区",
  );
  assert.equal(
    inferDistrictFromAddress(
      "江苏省南京江宁区东山街道竹山路68号万达广场",
      "江苏",
    ),
    "江宁区",
  );
  assert.equal(
    inferDistrictFromAddress("广东省东莞市东城街道东泰社区鸿福东路1号", "广东"),
    null,
  );
  assert.equal(
    inferDistrictFromAddress("湖北省武汉市东湖高新区光谷世界城3楼", "湖北"),
    null,
  );

  const [uncached] = mergeLiveLocations(
    [
      {
        ...raw,
        province: "河南",
        address: "河南省邓州市湍北天基茂业商业4号楼",
      },
    ],
    [],
    [],
  );
  assert.equal(uncached.city, "邓州市");
  assert.equal(uncached.longitude, null);
});

test("region filtering cascades province, city, and optional district", () => {
  const stores = [
    { ...enriched, placeId: "gz-tianhe", district: "天河区" },
    { ...enriched, placeId: "gz-unknown", district: null },
    {
      ...enriched,
      placeId: "sz-nanshan",
      city: "深圳市",
      district: "南山区",
    },
    {
      ...enriched,
      placeId: "sh-huangpu",
      province: "上海",
      city: "上海市",
      district: "黄浦区",
    },
  ];

  assert.deepEqual(
    filterStoresByRegion(stores, { province: "广东", city: "广州市" }).map(
      (store) => store.placeId,
    ),
    ["gz-tianhe", "gz-unknown"],
  );
  assert.deepEqual(
    filterStoresByRegion(stores, {
      province: "广东",
      city: "广州",
      district: "天河区",
    }).map((store) => store.placeId),
    ["gz-tianhe"],
  );
  assert.equal(
    filterStoresByRegion(stores, { province: "上海", city: "上海市" }).length,
    1,
  );
});

test("province change keeps a city selected instead of going through an empty city", () => {
  const stores = [
    { ...enriched, placeId: "dg", city: "东莞市", district: "东城区" },
    { ...enriched, placeId: "gz-tianhe", city: "广州市", district: "天河区" },
    {
      ...enriched,
      placeId: "hz",
      province: "浙江",
      city: "杭州市",
      district: "西湖区",
    },
    {
      ...enriched,
      placeId: "nb",
      province: "浙江",
      city: "宁波市",
      district: "海曙区",
    },
  ];

  assert.deepEqual(
    provincesFromStores(stores).map(([key]) => key),
    ["广东", "浙江"],
  );
  const guangdongCities = citiesInProvince(stores, "广东");
  assert.equal(resolveCitySelection(guangdongCities, ""), "广州");
  assert.equal(resolveCitySelection(guangdongCities, "东莞"), "东莞");
  assert.deepEqual(districtsInCity(stores, "广东", "广州"), ["天河区"]);

  const zhejiangCities = citiesInProvince(stores, "浙江");
  assert.equal(
    resolveCitySelection(zhejiangCities, ""),
    zhejiangCities[0]?.[0],
  );
  assert.notEqual(resolveCitySelection(zhejiangCities, ""), "");
});

test("AMap locate payloads map onto split province/city/district lists", () => {
  const provinces = ["广东", "浙江", "北京"];
  const guangzhouCities = [
    ["广州", "广州市"],
    ["深圳", "深圳市"],
  ];

  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      cities: guangzhouCities,
      districts: ["番禺区", "天河区"],
      detected: {
        province: "广东省",
        city: "广州市",
        district: "天河区",
      },
    }),
    { province: "广东", city: "广州", district: "天河区" },
  );
  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      cities: guangzhouCities,
      districts: ["番禺区", "天河区"],
      detected: { province: "广东省", city: "广州市", district: "天河" },
    }),
    { province: "广东", city: "广州", district: "天河区" },
  );
  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      detected: { province: "浙江省", city: "杭州市", district: "西湖区" },
    }),
    { province: "浙江", city: "杭州", district: "西湖区" },
  );
  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      detected: { province: "北京市", city: null, district: "朝阳区" },
    }),
    { province: "北京", city: "北京", district: "朝阳区" },
  );
  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      cities: guangzhouCities,
      detected: { province: "广东省", city: null, district: "南山区" },
    }),
    { province: "广东", city: "", district: "南山区" },
  );
  assert.equal(
    resolveRegionFromLists({
      provinces,
      detected: { province: null, city: null, district: null },
    }),
    null,
  );
  assert.equal(resolveCitySelection(guangzhouCities, "广州市"), "广州");

  assert.deepEqual(
    detectedRegionFromAmapResult({
      addressComponent: {
        province: "广东省",
        city: [],
        district: "番禺区",
      },
    }),
    { province: "广东省", city: null, district: "番禺区" },
  );
  assert.deepEqual(
    detectedRegionFromAmapResult({
      regeocode: {
        addressComponent: {
          province: "浙江省",
          city: "杭州市",
          district: "西湖区",
        },
      },
    }),
    { province: "浙江省", city: "杭州市", district: "西湖区" },
  );
});

test("locate while browsing another province still maps onto the detected region", () => {
  const provinces = ["贵州", "广东", "浙江", "北京"];
  const anshunCities = [["安顺", "安顺市"]];
  const anshunDistricts = ["西秀区", "平坝区"];

  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      cities: anshunCities,
      citiesProvince: "贵州",
      districts: anshunDistricts,
      detected: {
        province: "广东省",
        city: "广州市",
        district: "番禺区",
      },
    }),
    { province: "广东", city: "广州", district: "番禺区" },
  );
  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      detected: {
        province: "广东省",
        city: "广州市",
        district: "番禺",
      },
    }),
    { province: "广东", city: "广州", district: "番禺" },
  );
  assert.deepEqual(
    resolveRegionFromLists({
      provinces,
      detected: {
        province: null,
        city: "广州市",
        district: "番禺区",
        adcode: "440113",
      },
    }),
    { province: "广东", city: "广州", district: "番禺区" },
  );
  assert.equal(provinceFromAdcode(provinces, "440113"), "广东");
  assert.equal(
    resolveRegionFromLists({
      provinces,
      cities: anshunCities,
      citiesProvince: "贵州",
      detected: { province: null, city: "广州市", district: "番禺区" },
    }),
    null,
  );
});

test("same-province locate switches 珠海/香洲 to 广州/番禺 and city list does not snap back", () => {
  const provinces = ["广东", "浙江", "北京"];
  const guangdongCities = [
    ["广州", "广州市"],
    ["深圳", "深圳市"],
    ["珠海", "珠海市"],
  ];

  assert.equal(
    shouldReverseGeocode({
      province: "广东省",
      city: "珠海市",
      district: "香洲区",
    }),
    false,
  );
  assert.deepEqual(
    preferGpsDetectedRegion(
      { province: "广东省", city: "广州市", district: "番禺区" },
      { province: "广东省", city: "珠海市", district: "香洲区" },
    ),
    { province: "广东省", city: "广州市", district: "番禺区" },
  );
  assert.deepEqual(
    preferGpsDetectedRegion(
      { province: "广东省", city: null, district: null },
      { province: "广东省", city: "珠海市", district: "香洲区" },
    ),
    { province: "广东省", city: null, district: null },
  );
  assert.deepEqual(
    detectedRegionFromAmapResult({
      formattedAddress: "广东省广州市番禺区小谷围街道大学城外环西路",
      addressComponent: {
        province: "广东省",
        city: "珠海市",
        district: "香洲区",
      },
    }),
    { province: "广东省", city: "广州市", district: "番禺区" },
  );

  const located = regionAfterLocate({
    provinces,
    cities: guangdongCities,
    citiesProvince: "广东",
    detected: {
      province: "广东省",
      city: "广州市",
      district: "番禺区",
    },
  });
  assert.deepEqual(located, {
    province: "广东",
    city: "广州",
    district: "番禺区",
  });
  assert.equal(
    syncFinderCityAfterLocate(guangdongCities, located?.city ?? ""),
    "广州",
  );
  assert.notEqual(
    syncFinderCityAfterLocate(guangdongCities, located?.city ?? ""),
    "珠海",
  );
  assert.equal(syncFinderCityAfterLocate(guangdongCities, ""), "广州");
});

const PANYU_GPS = Object.freeze({
  lng: 113.38,
  lat: 22.94,
  getLng() {
    return 113.38;
  },
  getLat() {
    return 22.94;
  },
});

const PANYU_CHROME_GPS = Object.freeze({
  lng: 113.384,
  lat: 22.937,
  getLng() {
    return 113.384;
  },
  getLat() {
    return 22.937;
  },
});

const PANYU_REGEO = Object.freeze({
  info: "OK",
  regeocode: {
    formattedAddress: "广东省广州市番禺区小谷围街道大学城外环西路",
    addressComponent: {
      province: "广东省",
      city: "广州市",
      district: "番禺区",
      adcode: "440113",
    },
  },
});

const PANYU_GEOLOCATION_ADDRESS = Object.freeze({
  formattedAddress: "广东省广州市番禺区大学城",
  addressComponent: {
    province: "广东省",
    city: "广州市",
    district: "番禺区",
  },
});

const ZHUHAI_GEOLOCATION_ADDRESS = Object.freeze({
  formattedAddress: "广东省珠海市香洲区",
  addressComponent: {
    province: "广东省",
    city: "珠海市",
    district: "香洲区",
  },
});

function mockAmapLocateSources(input) {
  const sources = {
    geolocationStatus: "",
    geolocationResult: {},
    geocoderStatus: null,
    geocoderResult: null,
  };
  class Geolocation {
    getCurrentPosition(callback) {
      callback(input.geolocation.status, input.geolocation.result);
    }
  }
  const Geocoder = input.geocoder.pluginMissing
    ? undefined
    : class {
        getAddress(_location, callback) {
          callback(input.geocoder.status, input.geocoder.result);
        }
      };
  new Geolocation().getCurrentPosition((status, result) => {
    sources.geolocationStatus = status;
    sources.geolocationResult = result;
    if (typeof Geocoder !== "function") return;
    new Geocoder().getAddress(result.position, (geocoderStatus, geocoderResult) => {
      sources.geocoderStatus = geocoderStatus;
      sources.geocoderResult = geocoderResult;
    });
  });
  return sources;
}

function simulateFinderLocate(input) {
  const sources = mockAmapLocateSources(input);
  const detected = resolveLocateDetectedRegion({
    gpsReverse: detectedRegionFromGeocoderCallback(
      sources.geocoderStatus ?? "",
      sources.geocoderResult,
    ),
    geolocation: detectedRegionFromAmapResult(sources.geolocationResult),
    serverReverse: input.serverRegeo
      ? detectedRegionFromAmapResult(input.serverRegeo)
      : undefined,
  });
  return {
    position: parseAmapPosition(sources.geolocationResult.position),
    applied: regionAfterLocate({
      provinces: input.provinces,
      cities: input.cities,
      citiesProvince: input.current.province,
      detected,
    }),
  };
}

test("simulated locate fills 广东/广州/番禺 from GPS even when filters are 海南/昌江", async () => {
  const provinces = ["海南", "广东", "浙江", "北京"];
  const hainanCities = [
    ["海口", "海口市"],
    ["昌江黎族自治县", "昌江黎族自治县"],
  ];
  const zhuhaiCities = [
    ["广州", "广州市"],
    ["珠海", "珠海市"],
    ["深圳", "深圳市"],
  ];
  const hainanCurrent = {
    province: "海南",
    city: "昌江黎族自治县",
    district: "",
  };
  const zhuhaiCurrent = {
    province: "广东",
    city: "珠海",
    district: "香洲区",
  };
  const panyuFilters = {
    province: "广东",
    city: "广州",
    district: "番禺区",
  };

  const caseA = simulateFinderLocate({
    current: hainanCurrent,
    provinces,
    cities: hainanCities,
    geolocation: {
      status: "complete",
      result: { position: PANYU_GPS },
    },
    geocoder: { status: "complete", result: PANYU_REGEO },
  });
  assert.deepEqual(caseA.position, [113.38, 22.94]);
  assert.deepEqual(caseA.applied, panyuFilters);
  assert.notEqual(caseA.applied?.city, "昌江黎族自治县");

  const caseAZhuhai = simulateFinderLocate({
    current: zhuhaiCurrent,
    provinces,
    cities: zhuhaiCities,
    geolocation: {
      status: "complete",
      result: {
        position: PANYU_GPS,
        ...ZHUHAI_GEOLOCATION_ADDRESS,
      },
    },
    geocoder: { status: "complete", result: PANYU_REGEO },
  });
  assert.deepEqual(caseAZhuhai.applied, panyuFilters);

  const caseB = simulateFinderLocate({
    current: hainanCurrent,
    provinces,
    cities: hainanCities,
    geolocation: {
      status: "complete",
      result: {
        position: PANYU_GPS,
        ...PANYU_GEOLOCATION_ADDRESS,
      },
    },
    geocoder: { pluginMissing: true },
  });
  assert.deepEqual(caseB.applied, panyuFilters);

  const caseBEmptyGeocoder = simulateFinderLocate({
    current: hainanCurrent,
    provinces,
    cities: hainanCities,
    geolocation: {
      status: "complete",
      result: {
        position: PANYU_GPS,
        address: "广东省广州市番禺区小谷围街道",
      },
    },
    geocoder: { status: "error", result: { info: "UNKNOWN_ERROR" } },
  });
  assert.deepEqual(caseBEmptyGeocoder.applied, panyuFilters);

  const caseC = simulateFinderLocate({
    current: zhuhaiCurrent,
    provinces,
    cities: zhuhaiCities,
    geolocation: {
      status: "complete",
      result: {
        position: PANYU_GPS,
        ...ZHUHAI_GEOLOCATION_ADDRESS,
      },
    },
    geocoder: { status: "complete", result: PANYU_REGEO },
  });
  assert.deepEqual(caseC.applied, panyuFilters);
  assert.notEqual(caseC.applied?.city, "珠海");

  const caseServer = simulateFinderLocate({
    current: hainanCurrent,
    provinces,
    cities: hainanCities,
    geolocation: {
      status: "complete",
      result: { position: PANYU_GPS },
    },
    geocoder: { status: "error", result: {} },
    serverRegeo: {
      status: "1",
      regeocode: {
        formatted_address: "广东省广州市番禺区小谷围街道",
        addressComponent: {
          province: "广东省",
          city: "广州市",
          district: "番禺区",
          adcode: "440113",
        },
      },
    },
  });
  assert.deepEqual(caseServer.applied, panyuFilters);

  const chromeGeolocation = {
    status: "complete",
    result: {
      position: PANYU_CHROME_GPS,
      info: "SUCCESS",
      message: "Get address fail",
    },
  };
  const chromeGeocoder = {
    status: "error",
    result: { info: "UNKNOWN_ERROR" },
  };
  const chromeWithoutServer = simulateFinderLocate({
    current: hainanCurrent,
    provinces,
    cities: hainanCities,
    geolocation: chromeGeolocation,
    geocoder: chromeGeocoder,
  });
  assert.deepEqual(chromeWithoutServer.position, [113.384, 22.937]);
  assert.equal(chromeWithoutServer.applied, null);
  assert.deepEqual(
    detectedRegionFromAmapResult({
      info: "SUCCESS",
      message: "Get address fail",
    }),
    { province: null, city: null, district: null },
  );

  const chromeWithServer = simulateFinderLocate({
    current: hainanCurrent,
    provinces,
    cities: hainanCities,
    geolocation: chromeGeolocation,
    geocoder: chromeGeocoder,
    serverRegeo: {
      status: "1",
      regeocode: {
        formatted_address: "广东省广州市番禺区南村镇",
        addressComponent: {
          province: "广东省",
          city: "广州市",
          district: "番禺区",
          adcode: "440113",
        },
      },
    },
  });
  assert.deepEqual(chromeWithServer.position, [113.384, 22.937]);
  assert.deepEqual(chromeWithServer.applied, panyuFilters);
  assert.notEqual(chromeWithServer.applied?.city, "昌江黎族自治县");

  const regeoUrl = locationRegeoUrl([113.384, 22.937]);
  assert.equal(
    regeoUrl,
    "/api/location-regeo?longitude=113.384&latitude=22.937",
  );
  assert.doesNotMatch(regeoUrl, /key=/u);
  const fromServer = await reverseGeocodeViaServer([113.384, 22.937], {
    fetchImpl: async (url, init) => {
      assert.equal(String(url), regeoUrl);
      assert.equal(init?.method, "GET");
      assert.equal(init?.body, undefined);
      return Response.json({
        province: "广东省",
        city: "广州市",
        district: "番禺区",
        adcode: "440113",
      });
    },
  });
  assert.deepEqual(
    {
      province: fromServer.province,
      city: fromServer.city,
      district: fromServer.district,
    },
    { province: "广东省", city: "广州市", district: "番禺区" },
  );
});

test("Guangdong city list folds mall and county-level labels into prefecture cities", async () => {
  const snapshot = JSON.parse(
    await readFile(
      new URL("../src/data/maidx-locations.snapshot.json", import.meta.url),
      "utf8",
    ),
  );
  const cities = listLocationCities(snapshot.locations, "广东");
  const labels = cities.map((item) => item.label);
  const keys = cities.map((item) => item.city);

  for (const junk of [
    "佛山顺德区大信新都汇3楼城市",
    "江门鹤山市",
    "韶关乐昌市",
    "中国广东省深圳市",
  ]) {
    assert.equal(labels.includes(junk), false, junk);
  }
  assert.equal(keys.includes("佛山顺德区大信新都汇3楼城"), false);
  assert.equal(keys.includes("江门鹤山"), false);
  assert.equal(keys.includes("韶关乐昌"), false);
  assert.equal(keys.includes("中国广东省深圳"), false);

  assert.deepEqual(
    cities.find((item) => item.city === "佛山"),
    { city: "佛山", label: "佛山市" },
  );
  assert.deepEqual(
    cities.find((item) => item.city === "江门"),
    { city: "江门", label: "江门市" },
  );
  assert.deepEqual(
    cities.find((item) => item.city === "韶关"),
    { city: "韶关", label: "韶关市" },
  );
  assert.deepEqual(
    cities.find((item) => item.city === "深圳"),
    { city: "深圳", label: "深圳市" },
  );

  const jiangmenStores = filterStoresByRegion(snapshot.locations, {
    province: "广东",
    city: "江门",
  });
  assert.ok(
    jiangmenStores.some(
      (store) =>
        store.address.includes("鹤山") || store.city === "江门鹤山市",
    ),
  );
  assert.ok(
    filterStoresByRegion(snapshot.locations, {
      province: "广东",
      city: "佛山",
    }).some((store) => store.city === "佛山顺德区大信新都汇3楼城市"),
  );
  assert.ok(
    filterStoresByRegion(snapshot.locations, {
      province: "广东",
      city: "韶关",
    }).some((store) => store.city === "韶关乐昌市"),
  );
  assert.ok(
    filterStoresByRegion(snapshot.locations, {
      province: "广东",
      city: "深圳",
    }).some((store) => store.city === "中国广东省深圳市"),
  );
});

const LIVE_GUANGDONG_JUNK_LABELS = [
  "佛山顺德区大信新都汇3楼城市",
  "江门鹤山市",
  "韶关乐昌市",
  "中国广东省深圳市",
];

function cityFixture(city, address, province = "广东") {
  return {
    id: `${province}-${city}-${address}`,
    placeId: `${province}-${city}-${address}`,
    province,
    arcadeName: city,
    address,
    addressHash: addressHash(address),
    city,
    adcode: null,
    citycode: null,
    district: null,
    matchLevel: null,
    longitude: null,
    latitude: null,
  };
}

test("live Guangdong junk city labels fold onto 佛山/江门/韶关/深圳", () => {
  const junkStores = [
    cityFixture(
      "佛山顺德区大信新都汇3楼城市",
      "广东佛山顺德区大信新都汇3楼城市英雄",
    ),
    cityFixture("江门鹤山市", "广东省江门鹤山市鹤山广场"),
    cityFixture(
      "韶关乐昌市",
      "广东省韶关乐昌市乐城街道盐围街9号悦购时代广场欢乐拾光",
    ),
    cityFixture(
      "中国广东省深圳市",
      "中国广东省深圳市光明区公明街道公明办事处公明镇长春南路西1号百佳华3楼",
    ),
  ];
  const prefectureStores = [
    cityFixture("佛山市", "广东省佛山市禅城区测试路1号"),
    cityFixture("江门市", "广东省江门市蓬江区测试路1号"),
    cityFixture("韶关市", "广东省韶关市浈江区测试路1号"),
    cityFixture("深圳市", "广东省深圳市南山区测试路1号"),
  ];

  for (const stores of [junkStores, [...junkStores, ...prefectureStores]]) {
    const cities = listLocationCities(stores, "广东");
    const labels = cities.map((item) => item.label);
    const keys = cities.map((item) => item.city);
    for (const junk of LIVE_GUANGDONG_JUNK_LABELS) {
      assert.equal(labels.includes(junk), false, junk);
    }
    assert.equal(keys.includes("佛山顺德区大信新都汇3楼城"), false);
    assert.equal(keys.includes("江门鹤山"), false);
    assert.equal(keys.includes("韶关乐昌"), false);
    assert.equal(keys.includes("中国广东省深圳"), false);
    assert.deepEqual(
      ["佛山", "江门", "韶关", "深圳"].every((key) => keys.includes(key)),
      true,
    );
    assert.equal(
      filterStoresByRegion(stores, { province: "广东", city: "江门" }).some(
        (store) => store.city === "江门鹤山市",
      ),
      true,
    );
    assert.equal(
      filterStoresByRegion(stores, { province: "广东", city: "佛山" }).some(
        (store) => store.city === "佛山顺德区大信新都汇3楼城市",
      ),
      true,
    );
    assert.equal(
      filterStoresByRegion(stores, { province: "广东", city: "韶关" }).some(
        (store) => store.city === "韶关乐昌市",
      ),
      true,
    );
    assert.equal(
      filterStoresByRegion(stores, { province: "广东", city: "深圳" }).some(
        (store) => store.city === "中国广东省深圳市",
      ),
      true,
    );
  }

  const hulunbuir = cityFixture(
    "呼伦贝尔市",
    "内蒙古自治区呼伦贝尔市海拉尔区河西步森百货新玩家潮玩",
    "内蒙古",
  );
  const hulunbuirManzhouli = cityFixture(
    "呼伦贝尔市",
    "内蒙古自治区呼伦贝尔市满洲里市兴华街道五道街友谊北方商厦三楼酷熊电玩",
    "内蒙古",
  );
  const innerMongolia = listLocationCities(
    [hulunbuir, hulunbuirManzhouli],
    "内蒙古",
  );
  assert.deepEqual(innerMongolia, [{ city: "呼伦贝尔", label: "呼伦贝尔市" }]);
  assert.equal(
    canonicalStoreCity(hulunbuirManzhouli, ["呼伦贝尔"]),
    "呼伦贝尔",
  );
});

test("AMap locate falls back to formattedAddress and reverse geocode when city is empty", () => {
  assert.equal(
    shouldReverseGeocode({
      province: "广东省",
      city: null,
      district: "番禺区",
    }),
    true,
  );
  assert.equal(
    shouldReverseGeocode({
      province: "广东省",
      city: "广州市",
      district: "番禺区",
    }),
    false,
  );
  assert.equal(
    shouldReverseGeocode({
      province: "北京市",
      city: "北京市",
      district: "朝阳区",
    }),
    false,
  );
  assert.equal(
    shouldReverseGeocode({ province: null, city: null, district: null }),
    true,
  );

  assert.deepEqual(
    detectedRegionFromFormattedAddress(
      "中国广东省广州市番禺区小谷围街道大学城外环西路",
    ),
    { province: "广东省", city: "广州市", district: "番禺区" },
  );
  assert.deepEqual(
    detectedRegionFromFormattedAddress("北京市朝阳区酒仙桥路"),
    { province: "北京市", city: "北京市", district: "朝阳区" },
  );
  assert.deepEqual(
    detectedRegionFromAmapResult({
      formattedAddress: "广东省广州市番禺区大学城外环西路382号",
      addressComponent: {
        province: "广东省",
        city: [],
        district: [],
      },
    }),
    { province: "广东省", city: "广州市", district: "番禺区" },
  );
  assert.deepEqual(
    detectedRegionFromAmapResult({
      regeocode: {
        formattedAddress: "广东省广州市番禺区小谷围街道",
        addressComponent: {
          province: [],
          city: [],
          district: [],
        },
      },
    }),
    { province: "广东省", city: "广州市", district: "番禺区" },
  );
});

test("finder defaults to Panyu and precise location resolves all cascade levels", () => {
  assert.deepEqual(FINDER_DEFAULT_REGION, {
    province: "广东",
    city: "广州",
    district: "番禺区",
  });
  assert.deepEqual(FINDER_DEFAULT_CENTER, [113.375067, 22.971363]);
  assert.equal(FINDER_DEFAULT_ZOOM, 18);
  assert.equal(FINDER_LOCATION_RADIUS_METERS, 5_000);

  const stores = [
    { ...enriched, placeId: "gz-tianhe", district: "天河区" },
    { ...enriched, placeId: "gz-panyu", district: "番禺区" },
  ];
  assert.deepEqual(
    resolveDetectedRegion(stores, {
      province: "广东省",
      city: "广州市",
      district: "番禺区",
    }),
    { province: "广东", city: "广州", district: "番禺区" },
  );
  assert.deepEqual(
    resolveDetectedRegion(stores, {
      province: "广东省",
      city: "广州市",
      district: "海珠区",
    }),
    { province: "广东", city: "广州", district: "" },
  );
});

test("database coordinate wins over snapshot when both match", () => {
  const cache = [
    {
      placeId: raw.placeId,
      sourceAddress: raw.address,
      addressHash: enriched.addressHash,
      province: raw.province,
      city: "广州市",
      adcode: "440100",
      citycode: "020",
      district: null,
      matchLevel: "兴趣点",
      longitude: 114.1,
      latitude: 22.5,
      status: "succeeded",
      attemptCount: 1,
      retryAfter: null,
    },
  ];

  const [merged] = mergeLiveLocations([raw], cache, [enriched]);
  assert.equal(merged.city, "广州市");
  assert.equal(merged.longitude, 114.1);
});

test("unknown cache yields to a more precise snapshot pin", () => {
  const unknownCache = [
    {
      placeId: raw.placeId,
      sourceAddress: raw.address,
      addressHash: enriched.addressHash,
      province: raw.province,
      city: "广州市",
      adcode: "440113",
      citycode: "020",
      district: "番禺区",
      matchLevel: "未知",
      longitude: 113.34913,
      latitude: 23.006183,
      status: "succeeded",
      attemptCount: 1,
      retryAfter: null,
    },
  ];
  const snapshot = [
    {
      ...enriched,
      matchLevel: "兴趣点",
      longitude: 113.331817,
      latitude: 22.992772,
    },
  ];
  const [merged] = mergeLiveLocations([raw], unknownCache, snapshot);
  assert.equal(merged.longitude, 113.331817);
  assert.equal(merged.latitude, 22.992772);
  assert.equal(merged.matchLevel, "兴趣点");
});

test("cross-province geocodes are discarded and the address city remains visible", () => {
  const wrongProvinceCache = [
    {
      placeId: raw.placeId,
      sourceAddress: raw.address,
      addressHash: enriched.addressHash,
      province: raw.province,
      city: "娄底市",
      adcode: "431302",
      citycode: "0738",
      district: "娄星区",
      matchLevel: "兴趣点",
      longitude: 112.006618,
      latitude: 27.727813,
      status: "succeeded",
      attemptCount: 1,
      retryAfter: null,
    },
  ];
  const [merged] = mergeLiveLocations([raw], wrongProvinceCache, []);
  assert.equal(merged.city, "广州市");
  assert.equal(merged.district, null);
  assert.equal(merged.longitude, null);
});

test("changed address never reuses stale coordinates", () => {
  const changed = { ...raw, address: "广东省广州市另一条路 2 号" };
  const [merged] = mergeLiveLocations([changed], [], [enriched]);
  assert.equal(merged.longitude, null);
  assert.equal(merged.city, "广州市");
});

test("geocode retry policy reuses success, invalidates changes, and honors cooldown", () => {
  const base = {
    placeId: raw.placeId,
    sourceAddress: raw.address,
    addressHash: enriched.addressHash,
    province: raw.province,
    city: null,
    adcode: null,
    citycode: null,
    district: null,
    matchLevel: null,
    longitude: null,
    latitude: null,
    attemptCount: 1,
    retryAfter: "2026-08-21T00:00:00.000Z",
  };
  assert.equal(
    canAttemptGeocode({ ...base, status: "succeeded" }, enriched.addressHash),
    false,
  );
  assert.equal(
    canAttemptGeocode(
      { ...base, status: "succeeded", matchLevel: "未知" },
      enriched.addressHash,
    ),
    true,
  );
  assert.equal(
    canAttemptGeocode(
      { ...base, status: "failed" },
      enriched.addressHash,
      new Date("2026-08-20T00:00:00Z"),
    ),
    false,
  );
  assert.equal(
    canAttemptGeocode({ ...base, status: "failed" }, addressHash("新地址")),
    true,
  );
  assert.equal(
    canAttemptGeocode(
      { ...base, status: "failed" },
      enriched.addressHash,
      new Date("2026-08-22T00:00:00Z"),
    ),
    true,
  );
});

test("distance ordering puts known nearest stores first and unknown last", () => {
  const stores = [
    { ...enriched, placeId: "unknown", longitude: null, latitude: null },
    { ...enriched, placeId: "far", longitude: 113.4, latitude: 23.1 },
    { ...enriched, placeId: "near", longitude: 113.301, latitude: 23.1 },
  ];
  const ordered = orderStores(stores, [113.3, 23.1]);
  assert.deepEqual(
    ordered.map((item) => item.placeId),
    ["near", "far", "unknown"],
  );
  assert.equal(formatDistance(950), "950 m");
  assert.equal(formatDistance(1_250), "1.3 km");
});

const jinwanWahlap = {
  id: "2061718833378533377",
  placeId: "5110",
  province: "广东",
  arcadeName: "星律StellaMellowdy珠海金湾店",
  address: "广东省珠海市金湾区三灶镇敏德巷9号商铺",
};

test("Jinwan vs Xiangzhou mismatch is treated as a geocode contradiction", () => {
  assert.equal(
    geocodeContradictsAddress(jinwanWahlap, {
      city: "珠海市",
      district: "香洲区",
      adcode: "440402",
    }),
    true,
  );
  assert.equal(
    geocodeContradictsAddress(jinwanWahlap, {
      city: "珠海市",
      district: "金湾区",
      adcode: "440404",
    }),
    false,
  );
  assert.equal(
    geocodeContradictsAddress(
      { province: "海南", address: "海南省陵水县椰林镇测试路1号" },
      { city: "陵水黎族自治县", district: "陵水黎族自治县", adcode: "469028" },
    ),
    false,
  );
  assert.deepEqual(
    alignGeocodeWithAddress(
      { province: "浙江", address: "浙江省杭州市下城区新天地购物中心" },
      { district: "拱墅区", city: "杭州市" },
    ),
    { district: "下城区", city: "杭州市" },
  );

  const xiangzhouCache = {
    placeId: jinwanWahlap.placeId,
    sourceAddress: jinwanWahlap.address,
    addressHash: addressHash(jinwanWahlap.address),
    province: jinwanWahlap.province,
    city: "珠海市",
    adcode: "440402",
    citycode: "0756",
    district: "香洲区",
    matchLevel: "兴趣点",
    longitude: 113.55295,
    latitude: 22.26243,
    status: "succeeded",
    attemptCount: 1,
    retryAfter: null,
  };
  assert.equal(shouldRefreshGeocode(jinwanWahlap, xiangzhouCache), true);
  assert.equal(
    shouldRefreshGeocode(jinwanWahlap, {
      ...xiangzhouCache,
      district: "金湾区",
      adcode: "440404",
      longitude: 113.360448,
      latitude: 22.115249,
    }),
    false,
  );

  const [merged] = mergeLiveLocations(
    [jinwanWahlap],
    [xiangzhouCache],
    [
      {
        ...jinwanWahlap,
        addressHash: xiangzhouCache.addressHash,
        city: "珠海市",
        adcode: "440402",
        citycode: "0756",
        district: "香洲区",
        matchLevel: "兴趣点",
        longitude: 113.55295,
        latitude: 22.26243,
      },
    ],
  );
  assert.equal(merged.city, "珠海市");
  assert.equal(merged.district, null);
  assert.equal(merged.longitude, null);

  const [fromSnapshot] = mergeLiveLocations(
    [jinwanWahlap],
    [xiangzhouCache],
    [
      {
        ...jinwanWahlap,
        addressHash: xiangzhouCache.addressHash,
        city: "珠海市",
        adcode: "440404",
        citycode: "0756",
        district: "金湾区",
        matchLevel: "兴趣点",
        longitude: 113.395225,
        latitude: 22.043275,
      },
    ],
  );
  assert.equal(fromSnapshot.district, "金湾区");
  assert.equal(fromSnapshot.longitude, 113.395225);
});

test("arcade brand tokens ignore city district suffixes and unmatched law-firm names", () => {
  assert.deepEqual(
    brandTokensFromArcade(jinwanWahlap.arcadeName, jinwanWahlap).sort(),
    ["stellamellowdy", "星律"].sort(),
  );
  assert.equal(streetTokenFromAddress(jinwanWahlap.address, "广东"), "敏德巷");
  assert.equal(
    streetTokenFromAddress(
      "广东省广州天河区中山大道1116号欢乐颂三楼宝贝王乐园",
      "广东",
    ),
    "中山大道",
  );
  assert.equal(
    streetTokenFromAddress("广州市番禺区东方白云花园56号铺", "广东"),
    "东方白云花园",
  );
  assert.deepEqual(
    brandTokensFromArcade("宝贝王广州天河欢乐颂店", {
      province: "广东",
      address: "广东省广州天河区中山大道1116号欢乐颂三楼宝贝王乐园",
    }).sort(),
    ["宝贝王", "欢乐颂"].sort(),
  );
  assert.equal(
    poiNameAgreesWithArcade(
      jinwanWahlap.arcadeName,
      "广东星石海律师事务所",
      jinwanWahlap,
    ),
    false,
  );
  assert.equal(
    poiNameAgreesWithArcade(jinwanWahlap.arcadeName, "看星法律", jinwanWahlap),
    false,
  );
  assert.equal(
    poiNameAgreesWithArcade(
      jinwanWahlap.arcadeName,
      "星律StellaMellowdy珠海金湾店",
      jinwanWahlap,
    ),
    true,
  );
});
