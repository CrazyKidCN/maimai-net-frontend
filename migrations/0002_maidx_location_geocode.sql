-- Persistent cache for Wahlap store address -> AMap coordinate enrichment.
-- User/device coordinates are intentionally never stored here.

create table if not exists maidx_location_geocode (
  place_id text primary key,
  source_address text not null,
  address_hash text not null,
  province text not null,
  city text,
  adcode text,
  citycode text,
  district text,
  match_level text,
  longitude double precision,
  latitude double precision,
  status text not null check (status in ('succeeded', 'failed')),
  failure_reason text,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_attempt_at timestamptz not null default now(),
  retry_after timestamptz,
  geocoded_at timestamptz,
  updated_at timestamptz not null default now(),
  check (
    (longitude is null and latitude is null)
    or
    (longitude between -180 and 180 and latitude between -90 and 90)
  ),
  check (
    (status = 'succeeded' and longitude is not null and latitude is not null and geocoded_at is not null)
    or
    (status = 'failed' and longitude is null and latitude is null)
  )
);

create index if not exists maidx_location_geocode_retry_idx
  on maidx_location_geocode (status, retry_after);
