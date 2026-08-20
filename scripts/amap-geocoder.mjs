import {
  alignGeocodeWithAddress,
  geocodeContradictsAddress,
  inferDistrictFromAddress,
  inferSearchCityFromAddress,
  isAdcodeInProvince,
  normalizeCityName,
  normalizeDistrictName,
  poiNameAgreesWithArcade,
  streetTokenFromAddress,
} from "../src/lib/locations/model.ts";

const AMAP_GEOCODE_URL = "https://restapi.amap.com/v3/geocode/geo";
const AMAP_PLACE_URL = "https://restapi.amap.com/v3/place/text";

function asText(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === "string" && item.trim());
    return typeof first === "string" ? first.trim() : null;
  }
  return null;
}

function parseLngLat(locationText) {
  if (typeof locationText !== "string") return null;
  const [longitudeText, latitudeText] = locationText.split(",");
  const longitude = Number(longitudeText);
  const latitude = Number(latitudeText);
  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  ) {
    return null;
  }
  return { longitude, latitude };
}

function poiMatchesProvince(province, poi) {
  const adcode = asText(poi?.adcode);
  if (adcode) return isAdcodeInProvince(province, adcode);
  const pname = asText(poi?.pname);
  if (!pname) return true;
  const stem = province
    .trim()
    .replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区)$/u, "");
  return !stem || pname.includes(stem);
}

function poiMatchesStore(location, poi, requireNameMatch = true) {
  if (!poiMatchesProvince(location.province, poi)) return false;
  if (
    geocodeContradictsAddress(location, {
      city: asText(poi.cityname),
      district: asText(poi.adname),
      adcode: asText(poi.adcode),
    })
  ) {
    return false;
  }
  if (!requireNameMatch) return true;
  return poiNameAgreesWithArcade(
    location.arcadeName ?? "",
    asText(poi.name),
    location,
  );
}

const RATE_LIMIT_INFOCODES = new Set(["10004", "10021", "10044"]);

function isRateLimited(body) {
  return (
    body?.status === "0" && RATE_LIMIT_INFOCODES.has(String(body?.infocode))
  );
}

async function requestAmapJson(url, params, options) {
  const {
    fetchImpl = fetch,
    requestJson,
    timeoutMs = 8_000,
    maxRateLimitRetries = 5,
  } = options;

  for (let attempt = 0; ; attempt += 1) {
    let body;
    if (requestJson) {
      body = await requestJson(url, params);
    } else {
      const target = new URL(url);
      for (const [name, value] of Object.entries(params)) {
        if (value != null) target.searchParams.set(name, String(value));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(target, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(
            `AMap geocoding request failed with HTTP ${response.status}`,
          );
        }
        body = await response.json();
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          throw new Error("AMap geocoding timed out");
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }

    if (!isRateLimited(body) || attempt >= maxRateLimitRetries) return body;
    await new Promise((resolve) => setTimeout(resolve, 2_000 * 2 ** attempt));
  }
}

function parsePlaceBody(body, location, requireNameMatch = true) {
  const pois = Array.isArray(body?.pois) ? body.pois : [];
  if (body?.status !== "1") return { match: null, hadPois: false };

  for (const poi of pois) {
    const coords = parseLngLat(poi?.location);
    if (!coords || !poiMatchesStore(location, poi, requireNameMatch)) continue;
    const city =
      asText(poi.cityname) ??
      inferSearchCityFromAddress(location.address, location.province) ??
      location.province;
    return {
      match: {
        city,
        adcode: asText(poi.adcode),
        citycode: asText(poi.citycode),
        district: asText(poi.adname),
        matchLevel: "兴趣点",
        longitude: coords.longitude,
        latitude: coords.latitude,
      },
      hadPois: true,
    };
  }
  return { match: null, hadPois: pois.length > 0 };
}

async function searchPlaceOnce(
  location,
  options,
  cityQuery,
  keywords,
  requireNameMatch = true,
) {
  try {
    const body = await requestAmapJson(
      AMAP_PLACE_URL,
      {
        key: options.key,
        keywords,
        city: cityQuery,
        citylimit: "true",
        offset: "5",
        output: "JSON",
      },
      options,
    );
    return parsePlaceBody(body, location, requireNameMatch);
  } catch {
    return { match: null, hadPois: false };
  }
}

async function searchPlace(location, options) {
  const keywords = asText(location.arcadeName);
  const expectedCity = inferSearchCityFromAddress(
    location.address,
    location.province,
  );
  const expectedDistrict = inferDistrictFromAddress(
    location.address,
    location.province,
  );
  const city = normalizeCityName(expectedCity ?? location.province);
  const districtQuery = expectedDistrict?.trim();

  if (keywords) {
    const first = await searchPlaceOnce(location, options, city, keywords);
    if (first.match) return first.match;

    if (
      first.hadPois &&
      districtQuery &&
      normalizeCityName(districtQuery) !== city &&
      normalizeDistrictName(districtQuery) !== city
    ) {
      const constrained = await searchPlaceOnce(
        location,
        options,
        districtQuery,
        keywords,
      );
      if (constrained.match) return constrained.match;
    }
  }

  const street = streetTokenFromAddress(location.address, location.province);
  if (street) {
    const streetHit = await searchPlaceOnce(
      location,
      options,
      districtQuery || city,
      street,
      false,
    );
    if (streetHit.match) return streetHit.match;
  }
  return null;
}

export async function geocodeWahlapLocation(location, options) {
  const { key } = options;
  if (!key?.trim())
    throw new Error(
      "Missing required server environment variable: AMAP_WEB_SERVICE_KEY",
    );

  const place = await searchPlace(location, options);
  if (place) return { ...place, source: "poi" };

  const address = geocodeAddressQuery(location);
  const body = await requestAmapJson(
    AMAP_GEOCODE_URL,
    {
      key,
      address,
      output: "JSON",
    },
    options,
  );
  const parsed = parseGeocodeBody(body, location);
  if (
    geocodeContradictsAddress(location, parsed) &&
    /^(省|市|区县|城市)$/u.test(parsed.matchLevel ?? "")
  ) {
    throw new Error("AMap geocoding returned a different district");
  }
  return {
    ...alignGeocodeWithAddress(location, parsed),
    source: "address",
  };
}

export function geocodeAddressQuery(location) {
  const address = String(location.address ?? "").trim();
  const province = String(location.province ?? "").trim();
  const stem = province.replace(
    /(特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区|省|市)$/u,
    "",
  );
  if (!address) return province;
  if (!stem) return address;
  if (
    address.startsWith(`${stem}省`) ||
    address.startsWith(`${stem}市`) ||
    address.startsWith(`${stem}特别行政区`) ||
    address.startsWith(`${stem}壮族自治区`) ||
    address.startsWith(`${stem}回族自治区`) ||
    address.startsWith(`${stem}维吾尔自治区`) ||
    address.startsWith(`${stem}自治区`)
  ) {
    return address;
  }
  if (address.startsWith(stem)) {
    return `${stem}省${address.slice(stem.length)}`;
  }
  const prefix = /^(北京|上海|天津|重庆)$/u.test(stem)
    ? `${stem}市`
    : /自治区$/u.test(province)
      ? province
      : `${stem}省`;
  return `${prefix}${address}`;
}

function parseGeocodeBody(body, location) {
  const first = Array.isArray(body?.geocodes) ? body.geocodes[0] : undefined;
  if (body?.status !== "1" || !first || typeof first.location !== "string") {
    const code = typeof body?.infocode === "string" ? body.infocode : "unknown";
    throw new Error(`AMap geocoding failed (${code})`);
  }

  const coords = parseLngLat(first.location);
  if (!coords) {
    throw new Error("AMap geocoding returned invalid coordinates");
  }

  const province = asText(first.province) ?? location.province;
  const city = asText(first.city) ?? province;
  const adcode = asText(first.adcode);
  if (!isAdcodeInProvince(location.province, adcode)) {
    throw new Error("AMap geocoding returned a different province");
  }
  return {
    city,
    adcode,
    citycode: asText(first.citycode),
    district: asText(first.district),
    matchLevel: asText(first.level),
    longitude: coords.longitude,
    latitude: coords.latitude,
  };
}

export async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function run() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.max(1, Math.min(concurrency, items.length || 1)) },
      run,
    ),
  );
  return results;
}
