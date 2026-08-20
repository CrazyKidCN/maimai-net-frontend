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

export const locationProvincesApiResponseSchema = locationApiMetadataSchema.extend({
  provinces: z.array(requiredText),
});

export const locationCitiesApiResponseSchema = locationApiMetadataSchema.extend({
  cities: z.array(locationCitySchema),
});

export const locationDistrictsApiResponseSchema = locationApiMetadataSchema.extend({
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
    source && isAdcodeInProvince(raw.province, source.adcode)
      ? source
      : undefined;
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

  return remainder.match(/^(.{2,20}?(?:自治州|地区|盟|市))/u)?.[1] ?? null;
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
      fallback.latitude !== null;
    const cacheUsable =
      cached != null &&
      cached.addressHash === hash &&
      hasUsableCoordinates(cached);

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

const municipalityStems = new Set(["北京", "上海", "天津", "重庆"]);

function isMunicipalityName(value: string): boolean {
  return municipalityStems.has(normalizeProvinceName(value));
}

export function normalizeDistrictName(value: string): string {
  return value
    .trim()
    .replace(
      /(特别行政区|自治县|自治旗|新区|矿区|区|县|市|旗|镇)$/u,
      "",
    );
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
  address?: unknown;
  adcode?: unknown;
  regeocode?: {
    addressComponent?: unknown;
    formattedAddress?: unknown;
  };
}): DetectedRegion {
  const raw = result.addressComponent ?? result.regeocode?.addressComponent;
  const component =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const province = adminText(component.province);
  const city = adminText(component.city);
  const district = adminText(component.district);
  const adcode = adminText(component.adcode) ?? adminText(result.adcode);
  const fromComponent: DetectedRegion = {
    province,
    city:
      city ??
      (province != null && isMunicipalityName(province) ? province : null),
    district,
    ...(adcode ? { adcode } : {}),
  };

  const formatted =
    adminText(result.formattedAddress) ??
    adminText(result.address) ??
    adminText(result.regeocode?.formattedAddress);
  if (!shouldReverseGeocode(fromComponent) || !formatted) {
    return fromComponent;
  }

  return mergeDetectedRegions(
    fromComponent,
    detectedRegionFromFormattedAddress(formatted),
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
  return [...new Set(
    stores.filter((store) => store.city).map((store) => store.province.trim()),
  )]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "zh-CN"));
}

export function listLocationCities(
  stores: EnrichedLocation[],
  province: string,
): LocationCity[] {
  const cities = new Map<string, string>();
  for (const store of stores) {
    if (store.province.trim() !== province.trim() || !store.city) continue;
    const city = normalizeCityName(store.city);
    if (city) cities.set(city, store.city.trim());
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
  return stores.filter(
    (store) =>
      store.province.trim() === filter.province.trim() &&
      store.city !== null &&
      normalizeCityName(store.city) === normalizeCityName(filter.city) &&
      (!district || store.district?.trim() === district),
  );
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
  const values = new Map<string, string>();
  const provinceKey = province.trim();
  for (const store of stores) {
    if (store.province.trim() !== provinceKey) continue;
    if (!store.city) continue;
    const key = normalizeCityName(store.city);
    if (key && !values.has(key)) values.set(key, store.city);
  }
  return sortedLabelEntries(values);
}

export function districtsInCity(
  stores: EnrichedLocation[],
  province: string,
  city: string,
): string[] {
  const values = new Set<string>();
  const provinceKey = province.trim();
  const cityKey = normalizeCityName(city);
  for (const store of stores) {
    if (
      store.province.trim() === provinceKey &&
      store.city !== null &&
      normalizeCityName(store.city) === cityKey &&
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
