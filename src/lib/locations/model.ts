import { z } from "zod";

const requiredText = z.string().trim().min(1);
const nullableText = z.string().trim().min(1).nullable();
const nullableCoordinate = z.number().finite().nullable();

export const wahlapLocationSchema = z.object({
  id: requiredText,
  placeId: requiredText,
  province: requiredText,
  arcadeName: requiredText,
  address: requiredText,
});

export const wahlapLocationsSchema = z.array(wahlapLocationSchema).min(1);

export const enrichedLocationSchema = wahlapLocationSchema
  .extend({
    addressHash: requiredText,
    city: nullableText,
    adcode: nullableText,
    citycode: nullableText,
    district: nullableText,
    matchLevel: nullableText,
    longitude: nullableCoordinate,
    latitude: nullableCoordinate,
  })
  .superRefine((value, ctx) => {
    const hasLongitude = value.longitude !== null;
    const hasLatitude = value.latitude !== null;
    if (hasLongitude !== hasLatitude) {
      ctx.addIssue({
        code: "custom",
        message: "longitude and latitude must both be present or both be null",
      });
    }
    if (
      value.longitude !== null &&
      (value.longitude < -180 || value.longitude > 180)
    ) {
      ctx.addIssue({ code: "custom", message: "longitude is out of range" });
    }
    if (
      value.latitude !== null &&
      (value.latitude < -90 || value.latitude > 90)
    ) {
      ctx.addIssue({ code: "custom", message: "latitude is out of range" });
    }
  });

export const locationSnapshotSchema = z.object({
  snapshotAt: z.iso.datetime(),
  locations: z.array(enrichedLocationSchema).min(1),
});

export const locationApiResponseSchema = z.object({
  source: z.enum(["live", "snapshot"]),
  snapshotAt: z.iso.datetime(),
  locations: z.array(enrichedLocationSchema),
});

const locationApiMetadataSchema = z.object({
  source: z.enum(["live", "snapshot"]),
  snapshotAt: z.iso.datetime(),
});

export const locationCitySchema = z.object({
  city: requiredText,
  label: requiredText,
});

export const locationProvincesApiResponseSchema =
  locationApiMetadataSchema.extend({
    provinces: z.array(requiredText),
  });

export const locationCitiesApiResponseSchema = locationApiMetadataSchema.extend(
  {
    cities: z.array(locationCitySchema),
  },
);

export const locationDistrictsApiResponseSchema =
  locationApiMetadataSchema.extend({
    districts: z.array(requiredText),
  });

export const locationProvinceQuerySchema = z.object({
  province: requiredText.max(64),
});

export const locationCityQuerySchema = locationProvinceQuerySchema.extend({
  province: requiredText.max(64),
  city: requiredText.max(64),
});

export const locationRegionQuerySchema = locationCityQuerySchema.extend({
  district: z.string().trim().max(64).default(""),
});

export type WahlapLocation = z.infer<typeof wahlapLocationSchema>;
export type EnrichedLocation = z.infer<typeof enrichedLocationSchema>;
export type LocationSnapshot = z.infer<typeof locationSnapshotSchema>;
export type LocationApiResponse = z.infer<typeof locationApiResponseSchema>;
export type LocationCity = z.infer<typeof locationCitySchema>;
export type LocationProvincesApiResponse = z.infer<
  typeof locationProvincesApiResponseSchema
>;
export type LocationCitiesApiResponse = z.infer<
  typeof locationCitiesApiResponseSchema
>;
export type LocationDistrictsApiResponse = z.infer<
  typeof locationDistrictsApiResponseSchema
>;

export const FINDER_DEFAULT_REGION = {
  province: "广东",
  city: "广州",
  district: "番禺区",
} as const;

/** GCJ-02 coordinate for 华立科技，广州市番禺区东环街迎星东路143号星力动漫产业园I1-I6. */
export const FINDER_DEFAULT_CENTER = [113.375067, 22.971363] as const;
export const FINDER_DEFAULT_ZOOM = 18;
export const FINDER_LOCATION_RADIUS_METERS = 5_000;

export type GeocodeCacheRecord = {
  placeId: string;
  sourceAddress: string;
  addressHash: string;
  province: string;
  city: string | null;
  adcode: string | null;
  citycode: string | null;
  district: string | null;
  matchLevel: string | null;
  longitude: number | null;
  latitude: number | null;
  status: "succeeded" | "failed";
  attemptCount: number;
  retryAfter: string | null;
};

export function normalizeSourceAddress(address: string): string {
  return address.normalize("NFKC").trim().replace(/\s+/g, " ");
}

/** Stable FNV-1a 64-bit hash; this is an invalidation key, not a security hash. */
export function addressHash(address: string): string {
  const normalized = normalizeSourceAddress(address);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= BigInt(normalized.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * prime);
  }
  return hash.toString(16).padStart(16, "0");
}

const provinceAdcodePrefixes: Record<string, string> = {
  北京: "11",
  天津: "12",
  河北: "13",
  山西: "14",
  内蒙古: "15",
  辽宁: "21",
  吉林: "22",
  黑龙江: "23",
  上海: "31",
  江苏: "32",
  浙江: "33",
  安徽: "34",
  福建: "35",
  江西: "36",
  山东: "37",
  河南: "41",
  湖北: "42",
  湖南: "43",
  广东: "44",
  广西: "45",
  海南: "46",
  重庆: "50",
  四川: "51",
  贵州: "52",
  云南: "53",
  西藏: "54",
  陕西: "61",
  甘肃: "62",
  青海: "63",
  宁夏: "64",
  新疆: "65",
};

export function isAdcodeInProvince(
  province: string,
  adcode: string | null,
): boolean {
  if (!adcode) return true;
  const stem = province
    .trim()
    .replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区)$/u, "");
  const expectedPrefix = provinceAdcodePrefixes[stem];
  return !expectedPrefix || adcode.startsWith(expectedPrefix);
}

function hasUsableCoordinates(
  value: Pick<GeocodeCacheRecord, "status" | "longitude" | "latitude">,
): value is typeof value & { longitude: number; latitude: number } {
  return (
    value.status === "succeeded" &&
    typeof value.longitude === "number" &&
    typeof value.latitude === "number"
  );
}

function fromCoordinateSource(
  raw: WahlapLocation,
  hash: string,
  source?:
    | GeocodeCacheRecord
    | Pick<
        EnrichedLocation,
        | "addressHash"
        | "city"
        | "adcode"
        | "citycode"
        | "district"
        | "matchLevel"
        | "longitude"
        | "latitude"
      >,
): EnrichedLocation {
  const trustedSource =
    source && !geocodeContradictsAddress(raw, source) ? source : undefined;
  return {
    ...raw,
    addressHash: hash,
    city:
      trustedSource?.city ?? inferCityFromAddress(raw.address, raw.province),
    adcode: trustedSource?.adcode ?? null,
    citycode: trustedSource?.citycode ?? null,
    district: trustedSource?.district ?? null,
    matchLevel: trustedSource?.matchLevel ?? null,
    longitude: trustedSource?.longitude ?? null,
    latitude: trustedSource?.latitude ?? null,
  };
}

function remainderAfterProvince(
  address: string,
  province: string,
): string | null {
  const normalizedAddress = normalizeSourceAddress(address).replace(
    /^(中华人民共和国|中国)/u,
    "",
  );
  const normalizedProvince = province.trim();
  if (!normalizedAddress || !normalizedProvince) return null;

  let remainder = normalizedAddress;
  const provinceStem = normalizedProvince.replace(
    /(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区)$/u,
    "",
  );
  if (provinceStem && remainder.startsWith(provinceStem)) {
    remainder = remainder
      .slice(provinceStem.length)
      .replace(/^(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区)/u, "");
  }
  return remainder;
}

export function inferCityFromAddress(
  address: string,
  province: string,
): string | null {
  const normalizedAddress = normalizeSourceAddress(address);
  const normalizedProvince = province.trim();
  if (!normalizedAddress || !normalizedProvince) return null;

  const municipalities = new Set(["北京", "上海", "天津", "重庆"]);
  if (
    municipalities.has(normalizedProvince.replace(/市$/u, "")) &&
    normalizedAddress.startsWith(normalizedProvince.replace(/市$/u, ""))
  ) {
    return `${normalizedProvince.replace(/市$/u, "")}市`;
  }

  const remainder = remainderAfterProvince(address, province);
  const match = remainder?.match(/^(.{2,20}?(?:自治州|地区|盟|市))/u)?.[1];
  if (!match) return null;
  if (/城市$/u.test(match)) return null;
  if (/楼|新都汇|广场/u.test(match)) return null;
  if (/区/u.test(match) && !/(?:地区|新区|矿区)$/u.test(match)) return null;
  return match;
}

const IMPLIED_CITY_BEFORE_DISTRICT =
  /^([\u4e00-\u9fff]{2,4})((?:[\u4e00-\u9fff]{2}(?:新区|区)|[\u4e00-\u9fff]{1,2}县))/u;

export function inferSearchCityFromAddress(
  address: string,
  province: string,
): string | null {
  const named = inferCityFromAddress(address, province);
  if (named) return named;
  const remainder = remainderAfterProvince(address, province);
  if (!remainder) return null;
  const implied = remainder.match(IMPLIED_CITY_BEFORE_DISTRICT);
  if (!implied) return null;
  const stem = implied[1];
  if (
    !stem ||
    /(?:市|县|区|省)$/u.test(stem) ||
    FUNCTIONAL_DISTRICT.test(implied[0])
  ) {
    return null;
  }
  return `${stem}市`;
}

const ADMIN_DISTRICT_IN_ADDRESS =
  /^([\u4e00-\u9fff]{1,6}?(?:自治县|自治旗|新区|矿区|区|县))/u;
const NON_ADMIN_DISTRICT_TAIL =
  /(?:社区|街区|园区|景区|小区|校区|片区|馆区|楼区|商区)$/u;
const FUNCTIONAL_DISTRICT =
  /高新|开发|经开|保税|工业园|合作区|综改|示范区|度假区|临空|航空港/u;

function districtsAgree(left: string, right: string): boolean {
  const a = normalizeDistrictName(left);
  const b = normalizeDistrictName(right);
  if (a === b) return true;
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  return (
    shorter.length >= 2 && longer.startsWith(shorter) && /族|自治/u.test(longer)
  );
}

function cityNameAgrees(
  expectedCity: string,
  geocode: { city?: string | null; district?: string | null },
): boolean {
  const expected = normalizeCityName(expectedCity);
  const actualCity = geocode.city?.trim();
  const actualDistrict = geocode.district?.trim();
  if (actualCity && normalizeCityName(actualCity) === expected) return true;
  if (!actualDistrict) return false;
  return (
    normalizeCityName(actualDistrict) === expected ||
    normalizeDistrictName(actualDistrict) === expected
  );
}

export function inferDistrictFromAddress(
  address: string,
  province: string,
): string | null {
  const remainder = remainderAfterProvince(address, province);
  if (!remainder) return null;

  const city = inferCityFromAddress(address, province);
  let afterCity: string;
  if (city && remainder.startsWith(city)) {
    afterCity = remainder.slice(city.length);
  } else {
    // "南京江宁区" / "广州天河区" — the city 市 suffix is often omitted.
    const impliedCity = remainder.match(IMPLIED_CITY_BEFORE_DISTRICT);
    afterCity = impliedCity
      ? remainder.slice(impliedCity[1].length)
      : remainder;
  }

  const match = afterCity.match(ADMIN_DISTRICT_IN_ADDRESS)?.[1];
  if (!match || NON_ADMIN_DISTRICT_TAIL.test(match)) return null;
  if (FUNCTIONAL_DISTRICT.test(match)) return null;
  const stem = match.replace(/(自治县|自治旗|新区|矿区|区|县|旗)$/u, "");
  if (match.endsWith("自治县") || match.endsWith("自治旗")) {
    if (stem.length < 2 || stem.length > 8) return null;
  } else if (match.endsWith("县")) {
    if (stem.length < 1 || stem.length > 2) return null;
  } else if (stem.length < 2 || stem.length > 4) {
    return null;
  }
  return match;
}

export function streetTokenFromAddress(
  address: string,
  province: string,
): string | null {
  const remainder = remainderAfterProvince(address, province);
  if (!remainder) return null;
  const city = inferSearchCityFromAddress(address, province);
  const district = inferDistrictFromAddress(address, province);
  let text = remainder;
  if (city) {
    if (text.startsWith(city)) text = text.slice(city.length);
    else {
      const stem = normalizeCityName(city);
      if (stem && text.startsWith(stem)) text = text.slice(stem.length);
    }
  }
  if (district && text.startsWith(district)) text = text.slice(district.length);
  const alley = [...text.matchAll(/([\u4e00-\u9fff]{2}巷)/gu)].at(-1)?.[1];
  if (alley) return alley;
  const road = text.match(/([\u4e00-\u9fff]{2,8}(?:大道|路|街|弄))/u)?.[1];
  if (road) return road;
  const venues = [...text.matchAll(/([\u4e00-\u9fff]{2,8}(?:花园|广场|中心))/gu)];
  if (venues.length === 0) return null;
  return venues.map((match) => match[1]).sort((a, b) => b.length - a.length)[0];
}

export function brandTokensFromArcade(
  arcadeName: string,
  location: Pick<WahlapLocation, "province" | "address">,
): string[] {
  let text = arcadeName.normalize("NFKC");
  const strip = [
    location.province,
    inferSearchCityFromAddress(location.address, location.province),
    inferDistrictFromAddress(location.address, location.province),
  ].flatMap((value) =>
    value
      ? [value, normalizeCityName(value), normalizeDistrictName(value)]
      : [],
  );
  for (const value of strip) {
    if (value.length >= 2) text = text.replaceAll(value, " ");
  }
  text = text.replace(/店/gu, " ");
  const tokens = [
    ...[...text.matchAll(/[A-Za-z][A-Za-z0-9]{2,}/gu)].map((match) =>
      match[0].toLowerCase(),
    ),
    ...[...text.matchAll(/[\u4e00-\u9fff]{2,}/gu)].map((match) => match[0]),
  ];
  return [...new Set(tokens)];
}

export function poiNameAgreesWithArcade(
  arcadeName: string,
  poiName: string | null | undefined,
  location: Pick<WahlapLocation, "province" | "address">,
): boolean {
  const name = poiName?.trim();
  if (!arcadeName.trim() || !name) return false;
  const tokens = brandTokensFromArcade(arcadeName, location);
  if (tokens.length === 0) return false;
  const haystack = name.normalize("NFKC").toLowerCase();
  return tokens.some((token) => haystack.includes(token.toLowerCase()));
}

export function geocodeContradictsAddress(
  location: Pick<WahlapLocation, "province" | "address">,
  geocode: {
    city?: string | null;
    district?: string | null;
    adcode?: string | null;
  },
): boolean {
  if (!isAdcodeInProvince(location.province, geocode.adcode ?? null)) {
    return true;
  }

  const expectedCity = inferCityFromAddress(
    location.address,
    location.province,
  );
  if (
    expectedCity &&
    geocode.city?.trim() &&
    !cityNameAgrees(expectedCity, geocode)
  ) {
    return true;
  }

  const expectedDistrict = inferDistrictFromAddress(
    location.address,
    location.province,
  );
  const actualDistrict = geocode.district?.trim() || null;
  if (
    expectedDistrict &&
    actualDistrict &&
    !districtsAgree(expectedDistrict, actualDistrict)
  ) {
    return true;
  }

  return false;
}

export function alignGeocodeWithAddress<
  T extends { city?: string | null; district?: string | null },
>(location: Pick<WahlapLocation, "province" | "address">, geocode: T): T {
  const expectedDistrict = inferDistrictFromAddress(
    location.address,
    location.province,
  );
  if (
    expectedDistrict &&
    geocode.district &&
    !districtsAgree(expectedDistrict, geocode.district)
  ) {
    return { ...geocode, district: expectedDistrict };
  }
  return geocode;
}

export function mergeLiveLocations(
  live: WahlapLocation[],
  cache: GeocodeCacheRecord[],
  snapshot: EnrichedLocation[],
): EnrichedLocation[] {
  const cacheByPlace = new Map(cache.map((item) => [item.placeId, item]));
  const snapshotByPlace = new Map(snapshot.map((item) => [item.placeId, item]));

  return live.map((raw) => {
    const hash = addressHash(raw.address);
    const cached = cacheByPlace.get(raw.placeId);
    const fallback = snapshotByPlace.get(raw.placeId);
    const snapshotUsable =
      fallback != null &&
      fallback.addressHash === hash &&
      fallback.longitude !== null &&
      fallback.latitude !== null &&
      !geocodeContradictsAddress(raw, fallback);
    const cacheUsable =
      cached != null &&
      cached.addressHash === hash &&
      hasUsableCoordinates(cached) &&
      !geocodeContradictsAddress(raw, cached);

    if (cached && cacheUsable) {
      if (
        snapshotUsable &&
        fallback &&
        cached.matchLevel === "未知" &&
        fallback.matchLevel &&
        fallback.matchLevel !== "未知"
      ) {
        return fromCoordinateSource(raw, hash, fallback);
      }
      return fromCoordinateSource(raw, hash, cached);
    }

    if (snapshotUsable) {
      return fromCoordinateSource(raw, hash, fallback);
    }

    return fromCoordinateSource(raw, hash);
  });
}

export function canAttemptGeocode(
  cached: GeocodeCacheRecord | undefined,
  currentAddressHash: string,
  now = new Date(),
): boolean {
  if (!cached || cached.addressHash !== currentAddressHash) return true;
  if (cached.status === "succeeded") return cached.matchLevel === "未知";
  if (!cached.retryAfter) return true;
  return new Date(cached.retryAfter).getTime() <= now.getTime();
}

export function shouldRefreshGeocode(
  raw: Pick<WahlapLocation, "province" | "address">,
  cached: GeocodeCacheRecord | undefined,
  now = new Date(),
): boolean {
  if (canAttemptGeocode(cached, addressHash(raw.address), now)) return true;
  return geocodeContradictsAddress(raw, cached ?? {});
}

export function normalizeCityName(value: string): string {
  return value.trim().replace(/(特别行政区|自治州|地区|盟|市)$/u, "");
}

export function normalizeProvinceName(value: string): string {
  return value
    .trim()
    .replace(
      /(特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区|省|市)$/u,
      "",
    );
}

export type DetectedRegion = {
  province: string | null;
  city: string | null;
  district: string | null;
  adcode?: string | null;
};

export const EMPTY_DETECTED_REGION: DetectedRegion = {
  province: null,
  city: null,
  district: null,
};

const municipalityStems = new Set(["北京", "上海", "天津", "重庆"]);

function isMunicipalityName(value: string): boolean {
  return municipalityStems.has(normalizeProvinceName(value));
}

function asAdminRecord(value: unknown): Record<string, unknown> | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function normalizeDistrictName(value: string): string {
  return value
    .trim()
    .replace(/(特别行政区|自治县|自治旗|新区|矿区|区|县|市|旗|镇)$/u, "");
}

function adminText(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string" && item.trim()) return item.trim();
    }
  }
  return null;
}

export function provinceFromAdcode(
  provinces: readonly string[],
  adcode: string | null | undefined,
): string | null {
  const prefix = adcode?.trim().slice(0, 2);
  if (!prefix) return null;
  const stem = Object.entries(provinceAdcodePrefixes).find(
    ([, value]) => value === prefix,
  )?.[0];
  if (!stem) return null;
  return (
    provinces.find((item) => normalizeProvinceName(item) === stem) ?? null
  );
}

export function detectedRegionFromFormattedAddress(
  address: string,
): DetectedRegion {
  const normalized = normalizeSourceAddress(address).replace(
    /^(中华人民共和国|中国)/u,
    "",
  );
  if (!normalized) {
    return { province: null, city: null, district: null };
  }

  const province =
    normalized.match(
      /^(.+?(?:特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区|省|市))/u,
    )?.[1] ?? null;
  if (!province) {
    return { province: null, city: null, district: null };
  }

  const city = inferCityFromAddress(normalized, province);
  let remainder = normalized.startsWith(province)
    ? normalized.slice(province.length)
    : normalized
        .slice(normalizeProvinceName(province).length)
        .replace(
          /^(特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区|省|市)/u,
          "",
        );

  if (city) {
    if (remainder.startsWith(city)) remainder = remainder.slice(city.length);
    else {
      const stem = normalizeCityName(city);
      if (remainder.startsWith(stem)) {
        remainder = remainder.slice(stem.length).replace(/^市/u, "");
      }
    }
  }

  const district = city
    ? remainder.match(
        /^(.{1,20}?(?:自治县|自治旗|新区|矿区|区|县|旗|镇|市))/u,
      )?.[1] ?? null
    : null;

  return { province, city, district };
}

export function mergeDetectedRegions(
  primary: DetectedRegion,
  fallback: DetectedRegion,
): DetectedRegion {
  const adcode = primary.adcode ?? fallback.adcode;
  return {
    province: primary.province ?? fallback.province,
    city: primary.city ?? fallback.city,
    district: primary.district ?? fallback.district,
    ...(adcode ? { adcode } : {}),
  };
}

/**
 * Geolocation `needAddress` can name a different city than the GPS point
 * (same province included). Never fill city/district from that payload.
 */
export function preferGpsDetectedRegion(
  gps: DetectedRegion,
  geolocation: DetectedRegion,
): DetectedRegion {
  if (gps.province?.trim() || gps.city?.trim()) return gps;
  return geolocation;
}

export function detectedRegionHasProvinceCity(region: DetectedRegion): boolean {
  const province = region.province?.trim() ?? "";
  const city = region.city?.trim() ?? "";
  if (province && city) return true;
  if (province && isMunicipalityName(province)) return true;
  if (city && isMunicipalityName(city)) return true;
  return false;
}

/**
 * Client GPS reverse first, then GET /api/location-regeo for the same
 * point (Web 服务 Key, server-only), then Geolocation `needAddress`.
 * Geolocation can name 珠海 while the pin is in 番禺, so it is last.
 */
export function resolveLocateDetectedRegion(input: {
  gpsReverse: DetectedRegion;
  geolocation: DetectedRegion;
  serverReverse?: DetectedRegion;
}): DetectedRegion {
  const server = input.serverReverse ?? EMPTY_DETECTED_REGION;
  if (detectedRegionHasProvinceCity(input.gpsReverse)) return input.gpsReverse;
  if (detectedRegionHasProvinceCity(server)) return server;
  if (detectedRegionHasProvinceCity(input.geolocation)) return input.geolocation;
  return preferGpsDetectedRegion(
    preferGpsDetectedRegion(input.gpsReverse, server),
    input.geolocation,
  );
}

export function parseAmapPosition(
  position: unknown,
): readonly [number, number] | null {
  const record = asAdminRecord(position);
  if (!record) return null;
  const lng = Number(
    typeof record.getLng === "function"
      ? record.getLng()
      : record.lng,
  );
  const lat = Number(
    typeof record.getLat === "function"
      ? record.getLat()
      : record.lat,
  );
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
  return [lng, lat];
}

export function detectedRegionFromGeocoderCallback(
  status: string,
  result: unknown,
): DetectedRegion {
  if (status !== "complete") return EMPTY_DETECTED_REGION;
  const record = asAdminRecord(result);
  if (!record) return EMPTY_DETECTED_REGION;
  const info = adminText(record.info);
  if (info && info !== "OK") return EMPTY_DETECTED_REGION;
  return detectedRegionFromAmapResult(record);
}

export function locationRegeoUrl(
  position: readonly [number, number],
): string {
  const query = new URLSearchParams({
    longitude: String(position[0]),
    latitude: String(position[1]),
  });
  return `/api/location-regeo?${query}`;
}

export function detectedRegionFromLocateRegeoResponse(
  payload: unknown,
): DetectedRegion {
  const record = asAdminRecord(payload);
  if (!record) return EMPTY_DETECTED_REGION;
  const province = adminText(record.province);
  const city = adminText(record.city);
  const district = adminText(record.district);
  const adcode = adminText(record.adcode);
  if (!province && !city) return EMPTY_DETECTED_REGION;
  return {
    province,
    city,
    district,
    ...(adcode ? { adcode } : {}),
  };
}

export async function reverseGeocodeViaServer(
  position: readonly [number, number],
  dependencies: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<DetectedRegion> {
  try {
    const response = await (dependencies.fetchImpl ?? fetch)(
      locationRegeoUrl(position),
      {
        method: "GET",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(dependencies.timeoutMs ?? 8_000),
      },
    );
    if (!response.ok) return EMPTY_DETECTED_REGION;
    return detectedRegionFromLocateRegeoResponse(await response.json());
  } catch {
    return EMPTY_DETECTED_REGION;
  }
}

export function shouldReverseGeocode(detected: DetectedRegion): boolean {
  const province = detected.province?.trim() ?? "";
  const city = detected.city?.trim() ?? "";
  if (!province && !city) return true;
  if (!city) return !isMunicipalityName(province);
  if (!province) return !isMunicipalityName(city);
  return false;
}

export function detectedRegionFromAmapResult(result: {
  addressComponent?: unknown;
  formattedAddress?: unknown;
  formatted_address?: unknown;
  address?: unknown;
  adcode?: unknown;
  regeocode?: {
    addressComponent?: unknown;
    formattedAddress?: unknown;
    formatted_address?: unknown;
  };
}): DetectedRegion {
  const root = asAdminRecord(result) ?? {};
  const regeocode = asAdminRecord(root.regeocode) ?? asAdminRecord(result.regeocode);
  const addressObject = asAdminRecord(root.address);
  const raw =
    root.addressComponent ??
    result.addressComponent ??
    regeocode?.addressComponent ??
    (addressObject &&
    (addressObject.province != null ||
      addressObject.city != null ||
      addressObject.district != null)
      ? addressObject
      : undefined);
  const component = asAdminRecord(raw) ?? {};
  const province = adminText(component.province);
  const city = adminText(component.city);
  const district = adminText(component.district);
  const adcode =
    adminText(component.adcode) ??
    adminText(root.adcode) ??
    adminText(result.adcode);
  const fromComponent: DetectedRegion = {
    province,
    city:
      city ??
      (province != null && isMunicipalityName(province) ? province : null),
    district,
    ...(adcode ? { adcode } : {}),
  };

  const formatted =
    adminText(root.formattedAddress) ??
    adminText(root.formatted_address) ??
    adminText(result.formattedAddress) ??
    adminText(result.formatted_address) ??
    adminText(root.address) ??
    adminText(regeocode?.formattedAddress) ??
    adminText(regeocode?.formatted_address);
  if (!formatted) return fromComponent;

  // Prefer the formatted GPS address when it disagrees with addressComponent.
  return mergeDetectedRegions(
    detectedRegionFromFormattedAddress(formatted),
    fromComponent,
  );
}

function matchAdminName(
  options: readonly string[],
  raw: string | null | undefined,
  normalize: (value: string) => string,
): string | null {
  if (!raw?.trim()) return null;
  const needle = normalize(raw);
  return options.find((item) => normalize(item) === needle) ?? null;
}

export function resolveRegionFromLists(input: {
  provinces: readonly string[];
  cities?: ReadonlyArray<readonly [string, string]>;
  citiesProvince?: string | null;
  districts?: readonly string[];
  detected: DetectedRegion;
}): RegionFilter | null {
  const province =
    matchAdminName(
      input.provinces,
      input.detected.province,
      normalizeProvinceName,
    ) ??
    (input.detected.city && isMunicipalityName(input.detected.city)
      ? matchAdminName(
          input.provinces,
          input.detected.city,
          normalizeProvinceName,
        )
      : null) ??
    provinceFromAdcode(input.provinces, input.detected.adcode);
  if (!province) return null;

  const cities =
    input.cities &&
    (!input.citiesProvince ||
      normalizeProvinceName(input.citiesProvince) ===
        normalizeProvinceName(province))
      ? input.cities
      : undefined;

  const rawCity = input.detected.city?.trim() ?? "";
  const cityLooksLikeProvince =
    rawCity !== "" &&
    normalizeProvinceName(rawCity) === normalizeProvinceName(province) &&
    normalizeCityName(rawCity) !== normalizeProvinceName(province);
  const cityNeedle =
    rawCity && !cityLooksLikeProvince ? normalizeCityName(rawCity) : "";
  const matchedCity = cityNeedle
    ? cities?.find(
        ([key, label]) =>
          normalizeCityName(key) === cityNeedle ||
          normalizeCityName(label) === cityNeedle,
      )
    : undefined;
  const city =
    matchedCity?.[0] ||
    cityNeedle ||
    (/市$/u.test(input.detected.province?.trim() ?? "") ? province : "");

  const rawDistrict = input.detected.district?.trim() ?? "";
  const district = rawDistrict
    ? (matchAdminName(
        input.districts ?? [],
        rawDistrict,
        normalizeDistrictName,
      ) ?? rawDistrict)
    : "";

  return { province, city, district };
}

/** Map a GPS-detected region onto finder lists without using the previous city. */
export function regionAfterLocate(input: {
  provinces: readonly string[];
  cities?: ReadonlyArray<readonly [string, string]>;
  citiesProvince?: string | null;
  detected: DetectedRegion;
}): RegionFilter | null {
  const resolved = resolveRegionFromLists({
    provinces: input.provinces,
    detected: input.detected,
  });
  if (!resolved) return null;

  const cities =
    input.cities &&
    input.citiesProvince &&
    normalizeProvinceName(input.citiesProvince) ===
      normalizeProvinceName(resolved.province)
      ? input.cities
      : undefined;
  if (!cities?.length) return resolved;

  return {
    ...resolved,
    city: syncFinderCityAfterLocate(cities, resolved.city),
  };
}

export function resolveDetectedRegion(
  stores: EnrichedLocation[],
  detected: DetectedRegion,
): RegionFilter | null {
  const detectedCity = detected.city?.trim() || detected.province?.trim();
  if (!detectedCity) return null;

  const city = normalizeCityName(detectedCity);
  const province = detected.province
    ? normalizeProvinceName(detected.province)
    : null;
  const matches = stores.filter(
    (store) =>
      store.city !== null &&
      normalizeCityName(store.city) === city &&
      (!province || normalizeProvinceName(store.province) === province),
  );
  const district = detected.district?.trim() ?? "";
  const districtMatch = district
    ? matches.find((store) => store.district?.trim() === district)
    : undefined;
  const match = districtMatch ?? matches[0];
  if (!match || !match.city) return null;

  return {
    province: match.province.trim(),
    city: normalizeCityName(match.city),
    district: districtMatch ? district : "",
  };
}

export type RegionFilter = {
  province: string;
  city: string;
  district?: string;
};

export function listLocationProvinces(stores: EnrichedLocation[]): string[] {
  return [
    ...new Set(
      stores
        .filter((store) => store.city)
        .map((store) => store.province.trim()),
    ),
  ]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "zh-CN"));
}

const PREFECTURE_CITY_LABEL =
  /^[\u4e00-\u9fff]{2,4}(?:市|自治州|地区|盟)$/u;
const CONCATENATED_COUNTY_CITY =
  /^([\u4e00-\u9fff]{2})([\u4e00-\u9fff]{2})市$/u;
const ADMIN_TAIL_AFTER_CITY =
  /^(?:[\u4e00-\u9fff]{0,10}?(?:经济技术开发区|高新技术开发区|开发区|自治县|自治旗|新区|矿区|区|县|旗)|[\u4e00-\u9fff]{2,3}市)/u;

function remainderAfterNamedCity(
  remainder: string,
  city: string,
): string | null {
  if (remainder.startsWith(city)) return remainder.slice(city.length);
  const stem = normalizeCityName(city);
  if (remainder.startsWith(stem)) {
    return remainder.slice(stem.length).replace(/^市/u, "");
  }
  return null;
}

/**
 * `江门鹤山市` / `韶关乐昌市` match `{2,4}市` but are prefecture+county.
 * Real 4-hanzi prefectures (呼伦贝尔、乌鲁木齐) are followed by 区/县/旗
 * or a county-level 市 in the address.
 */
function splitConcatenatedCountyCity(
  city: string | null | undefined,
  address: string,
  province: string,
): string | null {
  const trimmed = city?.trim() ?? "";
  const match = trimmed.match(CONCATENATED_COUNTY_CITY);
  if (!match) return null;
  const remainder = remainderAfterProvince(address, province);
  const after =
    remainder != null ? remainderAfterNamedCity(remainder, trimmed) : null;
  if (after != null && ADMIN_TAIL_AFTER_CITY.test(after)) return null;
  return `${match[1]}市`;
}

function prefectureLabelForStore(
  store: Pick<EnrichedLocation, "province" | "city" | "address">,
): string | null {
  const rawCity = store.city?.trim() ?? "";
  const splitRaw = splitConcatenatedCountyCity(
    rawCity,
    store.address,
    store.province,
  );
  if (splitRaw) return splitRaw;
  if (rawCity && PREFECTURE_CITY_LABEL.test(rawCity)) return rawCity;

  const inferred =
    inferSearchCityFromAddress(store.address, store.province) ??
    inferCityFromAddress(store.address, store.province);
  return (
    splitConcatenatedCountyCity(inferred, store.address, store.province) ??
    inferred ??
    (rawCity || null)
  );
}

function prefectureDisplayLabel(stem: string, raw?: string | null): string {
  const trimmed = raw?.trim() ?? "";
  if (
    trimmed &&
    PREFECTURE_CITY_LABEL.test(trimmed) &&
    normalizeCityName(trimmed) === stem
  ) {
    return trimmed;
  }
  if (/(?:自治州|地区|盟)$/u.test(stem)) return stem;
  return `${stem}市`;
}

function prefectureStemsInProvince(
  stores: readonly EnrichedLocation[],
  province: string,
): string[] {
  const stems = new Set<string>();
  const provinceKey = province.trim();
  for (const store of stores) {
    if (store.province.trim() !== provinceKey) continue;
    const label = prefectureLabelForStore(store);
    if (label && PREFECTURE_CITY_LABEL.test(label)) {
      stems.add(normalizeCityName(label));
    }
  }
  return [...stems]
    .filter(
      (stem) =>
        stem.length >= 2 &&
        ![...stems].some((parent) => parent !== stem && stem.startsWith(parent)),
    )
    .sort((a, b) => b.length - a.length);
}

function foldCityOntoPrefecture(
  raw: string | null | undefined,
  stems: readonly string[],
): string | null {
  if (!raw?.trim()) return null;
  const normalized = normalizeCityName(raw);
  return (
    stems.find(
      (stem) =>
        normalized === stem ||
        normalized.startsWith(stem) ||
        raw.includes(stem),
    ) ?? null
  );
}

export function canonicalStoreCity(
  store: Pick<EnrichedLocation, "province" | "city" | "address">,
  prefectureStems: readonly string[],
): string | null {
  const rawCity = store.city?.trim() ?? "";
  const inferred =
    inferSearchCityFromAddress(store.address, store.province) ??
    inferCityFromAddress(store.address, store.province);
  const splitRaw = splitConcatenatedCountyCity(
    rawCity,
    store.address,
    store.province,
  );
  const splitInferred = splitConcatenatedCountyCity(
    inferred,
    store.address,
    store.province,
  );
  const folded =
    foldCityOntoPrefecture(splitRaw, prefectureStems) ??
    foldCityOntoPrefecture(rawCity, prefectureStems) ??
    foldCityOntoPrefecture(splitInferred, prefectureStems) ??
    foldCityOntoPrefecture(inferred, prefectureStems) ??
    (rawCity && PREFECTURE_CITY_LABEL.test(rawCity)
      ? null
      : foldCityOntoPrefecture(store.address, prefectureStems));
  if (folded) return folded;

  const leftover =
    splitRaw ??
    (rawCity && PREFECTURE_CITY_LABEL.test(rawCity) ? rawCity : null) ??
    splitInferred ??
    inferred;
  if (leftover && PREFECTURE_CITY_LABEL.test(leftover)) {
    const stem = normalizeCityName(leftover);
    if (
      !prefectureStems.some(
        (parent) => parent !== stem && stem.startsWith(parent),
      )
    ) {
      return stem;
    }
  }
  return null;
}

export function listLocationCities(
  stores: EnrichedLocation[],
  province: string,
): LocationCity[] {
  const stems = prefectureStemsInProvince(stores, province);
  const cities = new Map<string, string>();
  for (const store of stores) {
    if (store.province.trim() !== province.trim()) continue;
    const city = canonicalStoreCity(store, stems);
    if (!city) continue;
    const existing = cities.get(city);
    const label = prefectureDisplayLabel(city, store.city);
    if (
      !existing ||
      (PREFECTURE_CITY_LABEL.test(label) &&
        !PREFECTURE_CITY_LABEL.test(existing))
    ) {
      cities.set(city, label);
    }
  }

  return [...cities.entries()]
    .map(([city, label]) => ({ city, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "zh-CN"));
}

export function listLocationDistricts(
  stores: EnrichedLocation[],
  filter: Pick<RegionFilter, "province" | "city">,
): string[] {
  return [
    ...new Set(
      filterStoresByRegion(stores, filter)
        .map((store) => store.district?.trim())
        .filter((district): district is string => Boolean(district)),
    ),
  ].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

export function filterStoresByRegion(
  stores: EnrichedLocation[],
  filter: RegionFilter,
): EnrichedLocation[] {
  const district = filter.district?.trim() ?? "";
  const stems = prefectureStemsInProvince(stores, filter.province);
  const wantedCity = normalizeCityName(filter.city);
  return stores.filter((store) => {
    if (store.province.trim() !== filter.province.trim()) return false;
    const city = canonicalStoreCity(store, stems);
    return (
      city !== null &&
      normalizeCityName(city) === wantedCity &&
      (!district || store.district?.trim() === district)
    );
  });
}

function sortedLabelEntries(
  values: Map<string, string>,
): Array<[string, string]> {
  return [...values.entries()].sort((a, b) =>
    a[1].localeCompare(b[1], "zh-CN"),
  );
}

export function provincesFromStores(
  stores: EnrichedLocation[],
): Array<[string, string]> {
  const values = new Map<string, string>();
  for (const store of stores) {
    const key = store.province.trim();
    if (key && !values.has(key)) values.set(key, key);
  }
  return sortedLabelEntries(values);
}

export function citiesInProvince(
  stores: EnrichedLocation[],
  province: string,
): Array<[string, string]> {
  return listLocationCities(stores, province).map(
    (item) => [item.city, item.label] as [string, string],
  );
}

export function districtsInCity(
  stores: EnrichedLocation[],
  province: string,
  city: string,
): string[] {
  const values = new Set<string>();
  const stems = prefectureStemsInProvince(stores, province);
  const cityKey = normalizeCityName(city);
  for (const store of stores) {
    if (
      store.province.trim() === province.trim() &&
      canonicalStoreCity(store, stems) === cityKey &&
      store.district
    ) {
      values.add(store.district.trim());
    }
  }
  return [...values].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

/** Keep a valid city; otherwise prefer the finder default, then the first child. */
export function resolveCitySelection(
  cities: ReadonlyArray<readonly [string, string]>,
  selectedCity: string,
  preferredCity: string = FINDER_DEFAULT_REGION.city,
): string {
  const selected = normalizeCityName(selectedCity);
  const matched = cities.find(
    ([key, label]) =>
      key === selectedCity ||
      (selected !== "" &&
        (normalizeCityName(key) === selected ||
          normalizeCityName(label) === selected)),
  );
  if (matched) return matched[0];
  return (
    cities.find(([key]) => key === preferredCity)?.[0] ?? cities[0]?.[0] ?? ""
  );
}

/** After locate, keep the detected city even if another city is already loaded. */
export function syncFinderCityAfterLocate(
  cities: ReadonlyArray<readonly [string, string]>,
  selectedCity: string,
): string {
  return resolveCitySelection(
    cities,
    selectedCity,
    selectedCity.trim() ? selectedCity : FINDER_DEFAULT_REGION.city,
  );
}

export function compareStoreNames(
  a: EnrichedLocation,
  b: EnrichedLocation,
): number {
  return (
    a.arcadeName.localeCompare(b.arcadeName, "zh-CN") ||
    a.address.localeCompare(b.address, "zh-CN") ||
    a.placeId.localeCompare(b.placeId)
  );
}

export function haversineDistanceMeters(
  from: readonly [number, number],
  to: readonly [number, number],
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const [fromLng, fromLat] = from;
  const [toLng, toLat] = to;
  const latDelta = toRadians(toLat - fromLat);
  const lngDelta = toRadians(toLng - fromLng);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(fromLat)) *
      Math.cos(toRadians(toLat)) *
      Math.sin(lngDelta / 2) ** 2;
  return 6_371_008.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export type LocatedStore = EnrichedLocation & { distanceMeters: number | null };

export function orderStores(
  stores: EnrichedLocation[],
  userPosition: readonly [number, number] | null,
): LocatedStore[] {
  const located = stores.map((store) => ({
    ...store,
    distanceMeters:
      userPosition !== null &&
      store.longitude !== null &&
      store.latitude !== null
        ? haversineDistanceMeters(userPosition, [
            store.longitude,
            store.latitude,
          ])
        : null,
  }));

  return located.sort((a, b) => {
    if (a.distanceMeters !== null && b.distanceMeters !== null) {
      return a.distanceMeters - b.distanceMeters || compareStoreNames(a, b);
    }
    if (a.distanceMeters !== null) return -1;
    if (b.distanceMeters !== null) return 1;
    return compareStoreNames(a, b);
  });
}

export function formatDistance(distanceMeters: number): string {
  return distanceMeters < 1_000
    ? `${Math.max(1, Math.round(distanceMeters))} m`
    : `${(distanceMeters / 1_000).toFixed(distanceMeters < 10_000 ? 1 : 0)} km`;
}
