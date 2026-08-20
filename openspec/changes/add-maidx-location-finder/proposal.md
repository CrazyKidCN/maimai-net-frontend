## Why

The site has no way for players to discover nearby maimai DX locations, and Wahlap's public location page only offers province-level lists without map, precise-location sorting, or resilient offline behavior. A dedicated `/find` page can turn the official public store list into a location-aware experience while preserving the site's existing visual language and keeping third-party credentials out of source control.

## What Changes

- Add a responsive `/find` page that reuses the existing site header and footer, embeds AMap, and presents store markers alongside a synchronized store list.
- Let users explicitly request precise browser location, browse stores through province/city/district cascading controls, and sort geocoded stores by straight-line distance.
- Let users hand a coordinate-bearing store off to AMap, Baidu Maps, or Tencent Maps for driving navigation.
- Display official store counts and addresses; do not claim per-store cabinet counts because the Wahlap API does not provide them.
- Add a same-origin location API that validates Wahlap's public response, merges persisted geocoding data, and falls back to a checked-in enriched snapshot when the upstream data is unavailable or invalid.
- Persist geocoding results by stable store identity and source-address hash so unchanged addresses do not consume AMap geocoding quota again; retry failed geocodes with a cooldown.
- Keep the AMap Web Service key and JS API security code in server-side environment variables, and keep user coordinates in browser memory only.
- Update the existing footer disclaimer from indexing only public song data to indexing public song and store data, without changing the footer layout or styling.

## Capabilities

### New Capabilities

- `maidx-location-finder`: Covers store-data ingestion and fallback, persistent geocoding, city filtering, user-location distance sorting, map/list interaction, responsive presentation, privacy, and failure states for the `/find` page.

### Modified Capabilities

None.

## Impact

- Frontend routes and components: a new `/find` route and find-specific map, controls, and store-list components.
- Server/API: a same-origin locations endpoint plus AMap Web Service geocoding integration.
- Data and database: a checked-in enriched Wahlap snapshot and a Postgres-compatible geocode-cache migration; local in-memory PGLite continues to rely on the snapshot after restart.
- Dependencies/configuration: an AMap JS API loader/types dependency plus AMap and optional Tencent navigation environment-variable documentation using variable names only.
- Existing shared UI: add a compact “附近mai” `/find` link beside “主页” in both `SiteHeader` and `SiteFooter`, and retain the footer disclaimer update.
- External systems: Wahlap's public maimai DX location endpoint plus AMap JS/Web Service/URI, Baidu Maps URI, and Tencent Maps URI APIs.
