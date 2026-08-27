import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Pool } from "pg";

import {
  addressHash,
  isAdcodeInProvince,
  locationSnapshotSchema,
  mergeLiveLocations,
  shouldRefreshGeocode,
  wahlapLocationsSchema,
} from "../src/lib/locations/model.ts";
import { geocodeWahlapLocation, mapWithConcurrency } from "./amap-geocoder.mjs";
import { curlJson } from "./curl-json.mjs";

const WAHLAP_URL =
  "https://sega-register.wahlap.net/api/sega/maidx/rest/location";
const scriptDir = dirname(fileURLToPath(import.meta.url));
const defaultOutput = resolve(
  scriptDir,
  "../src/data/maidx-locations.snapshot.json",
);
const retryDelayMs = 24 * 60 * 60 * 1_000;

export function parseArgs(argv) {
  const options = {
    dryRun: false,
    force: false,
    concurrency: 4,
    limit: Infinity,
    minIntervalMs: 400,
    placeIds: [],
    output: defaultOutput,
    transport: "auto",
  };
  for (const arg of argv) {
    if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--force") options.force = true;
    else if (arg.startsWith("--concurrency="))
      options.concurrency = Number(arg.slice(14));
    else if (arg.startsWith("--limit=")) options.limit = Number(arg.slice(8));
    else if (arg.startsWith("--min-interval="))
      options.minIntervalMs = Number(arg.slice(15));
    else if (arg.startsWith("--place-id=")) {
      options.placeIds.push(
        ...arg
          .slice(11)
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      );
    } else if (arg.startsWith("--output="))
      options.output = resolve(arg.slice(9));
    else if (arg.startsWith("--transport=")) options.transport = arg.slice(12);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (
    !Number.isInteger(options.concurrency) ||
    options.concurrency < 1 ||
    options.concurrency > 10
  ) {
    throw new Error("--concurrency must be an integer between 1 and 10");
  }
  if (!(
    options.limit === Infinity ||
    (Number.isInteger(options.limit) && options.limit >= 0)
  )) {
    throw new Error("--limit must be a non-negative integer");
  }
  if (!Number.isInteger(options.minIntervalMs) || options.minIntervalMs < 0) {
    throw new Error("--min-interval must be a non-negative integer");
  }
  if (!["auto", "fetch", "curl"].includes(options.transport)) {
    throw new Error("--transport must be auto, fetch, or curl");
  }
  return options;
}

async function fetchWahlap(transport) {
  if (transport === "curl") {
    return { data: await curlJson(WAHLAP_URL), transport: "curl" };
  }
  try {
    const response = await fetch(WAHLAP_URL, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok)
      throw new Error(`Wahlap request failed with HTTP ${response.status}`);
    return { data: await response.json(), transport: "fetch" };
  } catch (error) {
    if (transport === "fetch") throw error;
    return { data: await curlJson(WAHLAP_URL), transport: "curl" };
  }
}

async function loadSnapshot(path) {
  try {
    const parsed = JSON.parse(await readFile(path, "utf8"));
    return locationSnapshotSchema.parse(parsed);
  } catch (error) {
    if (error?.code === "ENOENT") {
      return { snapshotAt: new Date(0).toISOString(), locations: [] };
    }
    throw error;
  }
}

function rowToCache(row) {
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
    retryAfter: row.retry_after
      ? new Date(row.retry_after).toISOString()
      : null,
  };
}

async function loadDatabaseCache(pool) {
  if (!pool) return [];
  const result = await pool.query(`
    select place_id, source_address, address_hash, province, city, adcode,
           citycode, district, match_level, longitude, latitude, status,
           attempt_count, retry_after
      from maidx_location_geocode
  `);
  return result.rows.map(rowToCache);
}

async function saveSuccess(pool, raw, hash, geocode) {
  if (!pool) return;
  await pool.query(
    `insert into maidx_location_geocode (
       place_id, source_address, address_hash, province, city, adcode, citycode,
       district, match_level, longitude, latitude, status, attempt_count,
       last_attempt_at, retry_after, geocoded_at, updated_at
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'succeeded',1,now(),null,now(),now())
     on conflict (place_id) do update set
       source_address=excluded.source_address, address_hash=excluded.address_hash,
       province=excluded.province, city=excluded.city, adcode=excluded.adcode,
       citycode=excluded.citycode, district=excluded.district,
       match_level=excluded.match_level, longitude=excluded.longitude,
       latitude=excluded.latitude, status='succeeded', failure_reason=null,
       attempt_count=maidx_location_geocode.attempt_count+1,
       last_attempt_at=now(), retry_after=null, geocoded_at=now(), updated_at=now()`,
    [
      raw.placeId,
      raw.address,
      hash,
      raw.province,
      geocode.city,
      geocode.adcode,
      geocode.citycode,
      geocode.district,
      geocode.matchLevel,
      geocode.longitude,
      geocode.latitude,
    ],
  );
}

async function saveFailure(pool, raw, hash, error, retryAfter) {
  if (!pool) return;
  await pool.query(
    `insert into maidx_location_geocode (
       place_id, source_address, address_hash, province, status, failure_reason,
       attempt_count, last_attempt_at, retry_after, updated_at
     ) values ($1,$2,$3,$4,'failed',$5,1,now(),$6,now())
     on conflict (place_id) do update set
       source_address=excluded.source_address, address_hash=excluded.address_hash,
       province=excluded.province, city=null, adcode=null, citycode=null,
       district=null, match_level=null, longitude=null, latitude=null,
       status='failed', failure_reason=excluded.failure_reason,
       attempt_count=maidx_location_geocode.attempt_count+1,
       last_attempt_at=now(), retry_after=excluded.retry_after,
       geocoded_at=null, updated_at=now()`,
    [
      raw.placeId,
      raw.address,
      hash,
      raw.province,
      error.message.slice(0, 500),
      retryAfter,
    ],
  );
}

function snapshotAsCache(snapshot) {
  return snapshot.locations
    .filter(
      (item) =>
        item.longitude !== null &&
        item.latitude !== null &&
        isAdcodeInProvince(item.province, item.adcode),
    )
    .map((item) => ({
      placeId: item.placeId,
      sourceAddress: item.address,
      addressHash: item.addressHash,
      province: item.province,
      city: item.city,
      adcode: item.adcode,
      citycode: item.citycode,
      district: item.district,
      matchLevel: item.matchLevel,
      longitude: item.longitude,
      latitude: item.latitude,
      status: "succeeded",
      attemptCount: 1,
      retryAfter: null,
    }));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const upstream = await fetchWahlap(options.transport);
  const live = wahlapLocationsSchema.parse(upstream.data);
  const snapshot = await loadSnapshot(options.output);

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;
  try {
    const databaseCache = await loadDatabaseCache(pool);
    const cacheByPlace = new Map(
      snapshotAsCache(snapshot).map((item) => [item.placeId, item]),
    );
    for (const item of databaseCache) cacheByPlace.set(item.placeId, item);

    const now = new Date();
    const pending = options.placeIds.length
      ? live.filter((raw) => options.placeIds.includes(raw.placeId))
      : options.force
        ? live
        : live.filter((raw) =>
            shouldRefreshGeocode(raw, cacheByPlace.get(raw.placeId), now),
          );
    const selected = pending.slice(0, options.limit);
    console.log(
      JSON.stringify({
        stores: live.length,
        cached: live.length - pending.length,
        pending: pending.length,
        selected: selected.length,
        placeIds: options.placeIds,
        database: Boolean(pool),
        dryRun: options.dryRun,
        force: options.force,
        transport: upstream.transport,
      }),
    );
    if (options.dryRun) return;

    const key = process.env.AMAP_WEB_SERVICE_KEY?.trim();
    if (selected.length > 0 && !key) {
      throw new Error(
        "Missing required server environment variable: AMAP_WEB_SERVICE_KEY",
      );
    }

    let completed = 0;
    let failed = 0;
    let poiHits = 0;
    let addressHits = 0;
    let rateLimitChain = Promise.resolve();
    let nextRequestAt = 0;
    const waitForRateSlot = () => {
      const ticket = rateLimitChain.then(async () => {
        const delay = Math.max(0, nextRequestAt - Date.now());
        if (delay > 0)
          await new Promise((resolveDelay) => setTimeout(resolveDelay, delay));
        nextRequestAt = Date.now() + options.minIntervalMs;
      });
      rateLimitChain = ticket.catch(() => undefined);
      return ticket;
    };
    await mapWithConcurrency(selected, options.concurrency, async (raw) => {
      const hash = addressHash(raw.address);
      try {
        await waitForRateSlot();
        const geocode = await geocodeWahlapLocation(raw, {
          key,
          timeoutMs: 15_000,
          requestJson:
            upstream.transport === "curl"
              ? (url, params) =>
                  curlJson(url, params, { sensitiveValues: [key] })
              : undefined,
        });
        if (geocode.source === "poi") poiHits += 1;
        else addressHits += 1;
        await saveSuccess(pool, raw, hash, geocode);
        cacheByPlace.set(raw.placeId, {
          placeId: raw.placeId,
          sourceAddress: raw.address,
          addressHash: hash,
          province: raw.province,
          ...geocode,
          status: "succeeded",
          attemptCount: (cacheByPlace.get(raw.placeId)?.attemptCount ?? 0) + 1,
          retryAfter: null,
        });
      } catch (error) {
        failed += 1;
        const safeError =
          error instanceof Error ? error : new Error("Unknown geocoding error");
        const retryAfter = new Date(Date.now() + retryDelayMs);
        await saveFailure(pool, raw, hash, safeError, retryAfter);
        cacheByPlace.set(raw.placeId, {
          placeId: raw.placeId,
          sourceAddress: raw.address,
          addressHash: hash,
          province: raw.province,
          city: null,
          adcode: null,
          citycode: null,
          district: null,
          matchLevel: null,
          longitude: null,
          latitude: null,
          status: "failed",
          attemptCount: (cacheByPlace.get(raw.placeId)?.attemptCount ?? 0) + 1,
          retryAfter: retryAfter.toISOString(),
        });
      }
      completed += 1;
      if (completed % 50 === 0 || completed === selected.length) {
        console.log(
          JSON.stringify({
            completed,
            total: selected.length,
            failed,
            poiHits,
            addressHits,
          }),
        );
      }
    });

    const locations = mergeLiveLocations(
      live,
      [...cacheByPlace.values()],
      snapshot.locations,
    );
    const output = {
      snapshotAt: new Date().toISOString(),
      locations: locations.sort((a, b) => a.placeId.localeCompare(b.placeId)),
    };
    locationSnapshotSchema.parse(output);
    await mkdir(dirname(options.output), { recursive: true });
    await writeFile(
      options.output,
      `${JSON.stringify(output, null, 2)}\n`,
      "utf8",
    );
    console.log(
      JSON.stringify({
        output: options.output,
        snapshotAt: output.snapshotAt,
        stores: locations.length,
        geocoded: locations.filter((item) => item.longitude !== null).length,
        missing: locations.filter((item) => item.longitude === null).length,
        failed,
        poiHits,
        addressHits,
      }),
    );
  } finally {
    await pool?.end();
  }
}

const isMain =
  Boolean(process.argv[1]) &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  main().catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Location refresh failed",
    );
    process.exitCode = 1;
  });
}
