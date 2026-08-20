import snapshotJson from "../../data/maidx-locations.snapshot.json" with { type: "json" };
import {
  filterStoresByRegion,
  locationApiResponseSchema,
  locationCitiesApiResponseSchema,
  locationDistrictsApiResponseSchema,
  locationProvincesApiResponseSchema,
  locationSnapshotSchema,
  listLocationCities,
  listLocationDistricts,
  listLocationProvinces,
  mergeLiveLocations,
  wahlapLocationsSchema,
  type GeocodeCacheRecord,
  type LocationApiResponse,
  type LocationCitiesApiResponse,
  type LocationDistrictsApiResponse,
  type LocationProvincesApiResponse,
  type LocationSnapshot,
  type RegionFilter,
} from "./model.ts";

export const WAHLAP_LOCATION_URL =
  "https://sega-register.wahlap.net/api/sega/maidx/rest/location";

const bundledSnapshot = locationSnapshotSchema.parse(snapshotJson);

type LocationServiceDependencies = {
  fetchImpl?: typeof fetch;
  listCache?: () => Promise<GeocodeCacheRecord[]>;
  snapshot?: LocationSnapshot;
  timeoutMs?: number;
};

const LOCATION_CACHE_TTL_MS = 60_000;
let cachedResponse: { expiresAt: number; value: LocationApiResponse } | null =
  null;
let pendingResponse: Promise<LocationApiResponse> | null = null;

async function fetchLiveLocations(fetchImpl: typeof fetch, timeoutMs: number) {
  const response = await fetchImpl(WAHLAP_LOCATION_URL, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(
      `Wahlap location request failed with HTTP ${response.status}`,
    );
  }
  return wahlapLocationsSchema.parse(await response.json());
}

async function loadLocationResponse(
  dependencies: LocationServiceDependencies = {},
): Promise<LocationApiResponse> {
  const snapshot = dependencies.snapshot ?? bundledSnapshot;

  try {
    const live = await fetchLiveLocations(
      dependencies.fetchImpl ?? fetch,
      dependencies.timeoutMs ?? 6_000,
    );
    let cache: GeocodeCacheRecord[] = [];
    try {
      const listCache =
        dependencies.listCache ??
        (await import("./geocode-cache.server.ts")).listGeocodeCache;
      cache = await listCache();
    } catch (error) {
      console.warn(
        "[locations] geocode cache unavailable; using bundled coordinates",
        error instanceof Error ? error.message : "unknown error",
      );
    }

    return locationApiResponseSchema.parse({
      source: "live",
      snapshotAt: snapshot.snapshotAt,
      locations: mergeLiveLocations(live, cache, snapshot.locations),
    });
  } catch (error) {
    console.warn(
      "[locations] Wahlap unavailable; serving bundled snapshot",
      error instanceof Error ? error.message : "unknown error",
    );
    return locationApiResponseSchema.parse({
      source: "snapshot",
      snapshotAt: snapshot.snapshotAt,
      locations: snapshot.locations,
    });
  }
}

async function getAllLocationResponse(
  dependencies: LocationServiceDependencies = {},
): Promise<LocationApiResponse> {
  if (Object.keys(dependencies).length > 0) {
    return loadLocationResponse(dependencies);
  }

  if (cachedResponse && cachedResponse.expiresAt > Date.now()) {
    return cachedResponse.value;
  }

  if (!pendingResponse) {
    pendingResponse = loadLocationResponse().then((value) => {
      cachedResponse = {
        value,
        expiresAt: Date.now() + LOCATION_CACHE_TTL_MS,
      };
      return value;
    });
  }

  try {
    return await pendingResponse;
  } finally {
    pendingResponse = null;
  }
}

export async function getLocationResponse(
  filter: RegionFilter,
  dependencies: LocationServiceDependencies = {},
): Promise<LocationApiResponse> {
  const response = await getAllLocationResponse(dependencies);
  return locationApiResponseSchema.parse({
    ...response,
    locations: filterStoresByRegion(response.locations, filter),
  });
}

export async function getLocationProvincesResponse(
  dependencies: LocationServiceDependencies = {},
): Promise<LocationProvincesApiResponse> {
  const response = await getAllLocationResponse(dependencies);
  return locationProvincesApiResponseSchema.parse({
    source: response.source,
    snapshotAt: response.snapshotAt,
    provinces: listLocationProvinces(response.locations),
  });
}

export async function getLocationCitiesResponse(
  province: string,
  dependencies: LocationServiceDependencies = {},
): Promise<LocationCitiesApiResponse> {
  const response = await getAllLocationResponse(dependencies);
  return locationCitiesApiResponseSchema.parse({
    source: response.source,
    snapshotAt: response.snapshotAt,
    cities: listLocationCities(response.locations, province),
  });
}

export async function getLocationDistrictsResponse(
  filter: Pick<RegionFilter, "province" | "city">,
  dependencies: LocationServiceDependencies = {},
): Promise<LocationDistrictsApiResponse> {
  const response = await getAllLocationResponse(dependencies);
  return locationDistrictsApiResponseSchema.parse({
    source: response.source,
    snapshotAt: response.snapshotAt,
    districts: listLocationDistricts(response.locations, filter),
  });
}
