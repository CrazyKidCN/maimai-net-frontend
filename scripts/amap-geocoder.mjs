import { isAdcodeInProvince } from "../src/lib/locations/model.ts";

const AMAP_GEOCODE_URL = "https://restapi.amap.com/v3/geocode/geo";

function asText(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === "string" && item.trim());
    return typeof first === "string" ? first.trim() : null;
  }
  return null;
}

export async function geocodeWahlapLocation(location, options) {
  const { key, fetchImpl = fetch, requestJson, timeoutMs = 8_000 } = options;
  if (!key?.trim())
    throw new Error(
      "Missing required server environment variable: AMAP_WEB_SERVICE_KEY",
    );

  const url = new URL(AMAP_GEOCODE_URL);
  url.searchParams.set("key", key);
  url.searchParams.set("address", `${location.province}${location.address}`);
  url.searchParams.set("output", "JSON");

  if (requestJson) {
    const body = await requestJson(AMAP_GEOCODE_URL, {
      key,
      address: `${location.province}${location.address}`,
      output: "JSON",
    });
    return parseGeocodeBody(body, location);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(
        `AMap geocoding request failed with HTTP ${response.status}`,
      );
    }
    return parseGeocodeBody(await response.json(), location);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("AMap geocoding timed out");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function parseGeocodeBody(body, location) {
  const first = Array.isArray(body?.geocodes) ? body.geocodes[0] : undefined;
  if (body?.status !== "1" || !first || typeof first.location !== "string") {
    const code = typeof body?.infocode === "string" ? body.infocode : "unknown";
    throw new Error(`AMap geocoding failed (${code})`);
  }

  const [longitudeText, latitudeText] = first.location.split(",");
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
    longitude,
    latitude,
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
