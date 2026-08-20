import { getSql } from "../db.ts";
import type { GeocodeCacheRecord } from "./model.ts";
export { canAttemptGeocode } from "./model.ts";

type GeocodeCacheRow = {
  place_id: string;
  source_address: string;
  address_hash: string;
  province: string;
  city: string | null;
  adcode: string | null;
  citycode: string | null;
  district: string | null;
  match_level: string | null;
  longitude: number | null;
  latitude: number | null;
  status: "succeeded" | "failed";
  attempt_count: number;
  retry_after: Date | string | null;
};

function mapRow(row: GeocodeCacheRow): GeocodeCacheRecord {
  return {
    placeId: row.place_id,
    sourceAddress: row.source_address,
    addressHash: row.address_hash,
    province: row.province,
    city: row.city,
    adcode: row.adcode,
    citycode: row.citycode,
    district: row.district,
    matchLevel: row.match_level,
    longitude: row.longitude,
    latitude: row.latitude,
    status: row.status,
    attemptCount: row.attempt_count,
    retryAfter:
      row.retry_after instanceof Date
        ? row.retry_after.toISOString()
        : row.retry_after,
  };
}

export async function listGeocodeCache(): Promise<GeocodeCacheRecord[]> {
  const sql = await getSql();
  const rows = await sql<GeocodeCacheRow>`
    select place_id, source_address, address_hash, province, city, adcode,
           citycode, district, match_level, longitude, latitude, status,
           attempt_count, retry_after
      from maidx_location_geocode
  `;
  return rows.map(mapRow);
}

export type SuccessfulGeocode = Omit<
  GeocodeCacheRecord,
  "status" | "attemptCount" | "retryAfter"
>;

export async function saveSuccessfulGeocode(
  value: SuccessfulGeocode,
): Promise<void> {
  const sql = await getSql();
  await sql`
    insert into maidx_location_geocode (
      place_id, source_address, address_hash, province, city, adcode,
      citycode, district, match_level, longitude, latitude, status,
      attempt_count, last_attempt_at, retry_after, geocoded_at, updated_at
    ) values (
      ${value.placeId}, ${value.sourceAddress}, ${value.addressHash}, ${value.province},
      ${value.city}, ${value.adcode}, ${value.citycode}, ${value.district},
      ${value.matchLevel}, ${value.longitude}, ${value.latitude}, 'succeeded',
      1, now(), null, now(), now()
    )
    on conflict (place_id) do update set
      source_address = excluded.source_address,
      address_hash = excluded.address_hash,
      province = excluded.province,
      city = excluded.city,
      adcode = excluded.adcode,
      citycode = excluded.citycode,
      district = excluded.district,
      match_level = excluded.match_level,
      longitude = excluded.longitude,
      latitude = excluded.latitude,
      status = 'succeeded',
      failure_reason = null,
      attempt_count = maidx_location_geocode.attempt_count + 1,
      last_attempt_at = now(),
      retry_after = null,
      geocoded_at = now(),
      updated_at = now()
  `;
}

export type FailedGeocode = Pick<
  GeocodeCacheRecord,
  "placeId" | "sourceAddress" | "addressHash" | "province"
> & { reason: string; retryAfter: Date };

export async function saveFailedGeocode(value: FailedGeocode): Promise<void> {
  const sql = await getSql();
  await sql`
    insert into maidx_location_geocode (
      place_id, source_address, address_hash, province, status, failure_reason,
      attempt_count, last_attempt_at, retry_after, updated_at
    ) values (
      ${value.placeId}, ${value.sourceAddress}, ${value.addressHash}, ${value.province},
      'failed', ${value.reason.slice(0, 500)}, 1, now(), ${value.retryAfter}, now()
    )
    on conflict (place_id) do update set
      source_address = excluded.source_address,
      address_hash = excluded.address_hash,
      province = excluded.province,
      city = null,
      adcode = null,
      citycode = null,
      district = null,
      match_level = null,
      longitude = null,
      latitude = null,
      status = 'failed',
      failure_reason = excluded.failure_reason,
      attempt_count = maidx_location_geocode.attempt_count + 1,
      last_attempt_at = now(),
      retry_after = excluded.retry_after,
      geocoded_at = null,
      updated_at = now()
  `;
}
