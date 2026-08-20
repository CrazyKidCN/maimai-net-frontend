import snapshotJson from "../../data/maidx-locations.snapshot.json" with { type: "json" };
import {
  locationApiResponseSchema,
  locationSnapshotSchema,
  mergeLiveLocations,
  wahlapLocationsSchema,
  type GeocodeCacheRecord,
  type LocationApiResponse,
  type LocationSnapshot,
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

export async function getLocationResponse(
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
