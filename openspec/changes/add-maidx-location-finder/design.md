## Context

The application is a React 19/TanStack Start site with file-based routes. Each page explicitly renders the shared `SiteHeader` and `SiteFooter`; the generated route tree is build output and must not be edited manually. Styling is Tailwind-based and uses the existing pink/cyan/lilac glass-card system.

Wahlap's public maimai DX location endpoint currently returns a flat array of stores with `id`, `placeId`, `province`, `arcadeName`, and `address`. It does not provide city, coordinates, or per-store cabinet counts. AMap is therefore needed both for the interactive map/user location and for a one-time enrichment of store addresses. The application already supports Postgres-compatible migrations and uses Neon when `DATABASE_URL` is configured; the no-configuration PGLite fallback is in-memory and does not survive process restarts.

The feature crosses browser UI, a same-origin server API, third-party services, checked-in fallback data, and persistent geocode caching. The design must keep third-party credentials out of source control and must not persist a player's location.

## Goals / Non-Goals

**Goals:**

- Provide a responsive `/find` page that uses the existing site chrome and visual language.
- Show official store names, addresses, and store counts on a synchronized AMap/list interface.
- Let a user explicitly request location, browse through province/city/district cascading controls, and sort coordinate-bearing stores by straight-line distance.
- Hand a selected coordinate-bearing store off to the user's chosen map client for driving navigation.
- Keep the experience useful when location permission, AMap, Wahlap, geocoding, or the production database is unavailable.
- Geocode each unchanged store address at most once and persist successful results for reuse.
- Keep AMap service credentials server-side and user coordinates client-side.

**Non-Goals:**

- Estimating or displaying per-store cabinet counts, occupancy, pricing, opening hours, or machine condition.
- In-site route planning, travel-time ranking, turn-by-turn navigation, user-submitted corrections, or store reviews. The page only hands a destination to an external map provider.
- Automatically requesting precise location on page load.
- Introducing a general-purpose background-job system; coordinate refresh is an explicit, repeatable maintenance operation.

## Decisions

### 1. Add a route-local feature without restructuring shared layout

`src/routes/find.tsx` will render `SiteHeader`, a find-specific main area, and `SiteFooter`, matching existing page composition. Find-specific components and logic will live under `src/components/find/` and `src/lib/locations/`. The shared header and footer each gain one compact “附近mai” link beside “主页”, without restructuring the shared layout. The footer disclaimer also changes from public song data to public song and store data.

Alternative considered: moving site chrome into the root route. Rejected because it changes every existing page and is unrelated to this feature.

### 2. Lazy-load AMap in a client-only component

The server-rendered route will provide controls, loading states, and the list shell without touching `window`. A client-only map component will load AMap JS API 2.0 after hydration, register only the required plugins (`Geolocation`, `CitySearch`, `MarkerCluster`, and basic controls), and destroy the map instance on unmount. The current-city point set will be rendered and dense points will use marker clustering.

Alternative considered: embedding an iframe. Rejected because an iframe cannot provide the required marker/list synchronization, geolocation flow, or custom store data.

### 3. Normalize all store data behind a same-origin API

`GET /api/locations` will fetch the Wahlap endpoint with a bounded timeout and validate that the response is a non-empty array whose required string fields are present. It will merge each live item with coordinates using this precedence:

1. a successful database cache entry with the same `placeId` and address hash;
2. a checked-in snapshot entry with the same `placeId` and address hash;
3. no coordinates when neither source matches.

If Wahlap fails validation or cannot be reached, the endpoint will return the checked-in enriched snapshot. The response will include `source: "live" | "snapshot"` and `snapshotAt` so the client can disclose stale data. Existing snapshot coordinates MUST NOT be attached to a changed address.

Alternative considered: fetching Wahlap directly from every browser. Rejected because it couples the UI to third-party CORS/availability, duplicates validation logic, and makes controlled fallback harder.

### 4. Use a checked-in enriched snapshot as the portable baseline

`src/data/maidx-locations.snapshot.json` will preserve the official fields and add normalized `city`, `adcode`, `longitude`, and `latitude` fields plus a snapshot timestamp. The initial snapshot is produced by a repeatable refresh script, reviewed for missing/low-quality geocodes, and committed. It supplies immediate coordinates when the database is empty and remains the full fallback when Wahlap is unavailable.

The snapshot is server-loaded or fetched through the location API; it is not imported into the global client bundle.

Alternative considered: raw official JSON only. Rejected because it cannot support city filtering, map markers, or distance sorting during an outage.

### 5. Persist geocodes by stable identity and address hash

A Postgres-compatible migration will add a `maidx_location_geocode` table keyed by `place_id`. It will store the source address/hash, normalized administrative fields, longitude/latitude, status, attempt timestamps, and retry timing. The refresh service will:

- reuse successful rows when the `placeId` and address hash match;
- geocode new stores once;
- invalidate and re-geocode when the source address changes;
- record failures and avoid retrying them until the cooldown expires;
- upsert successful results before exporting a refreshed snapshot.

The explicit refresh command, rather than user page traffic, performs bulk geocoding. This avoids request-time latency, serverless races, and quota spikes. Live stores without current coordinates remain visible in the address list but are excluded from markers and placed after distance-bearing results until the next refresh.

Alternative considered: browser `localStorage`. Rejected because it repeats quota use per browser/device, is untrusted, and does not help other users. Runtime request-triggered bulk geocoding was rejected because a traffic burst could consume quota and exceed serverless time limits.

### 6. Separate JS API and Web Service credentials

The public JS API key will be injected as `VITE_AMAP_KEY`. The JS API security code will remain in server configuration as `AMAP_SECURITY_JSCODE` and be applied through AMap's same-origin `serviceHost` proxy pattern in production; plaintext client configuration is limited to documented local development if required. Server-side address geocoding will use `AMAP_WEB_SERVICE_KEY`. Artifacts, source files, fixtures, logs, and API responses will contain variable names only, never credential values.

The production JS key must be restricted to approved domains. The Web Service key must never be sent to the browser.

### 7. Treat administrative browsing and precise distance as separate capabilities

The page will not prompt automatically. Province, city, and district controls cascade from the administrative fields already present in enriched store data. Province changes reset city to the first valid child and clear district; city changes clear district; district also offers an all-city option so records without a district remain discoverable. Because options are derived from available store records and upstream failure falls back to the bundled snapshot, zero-store administrative combinations are not exposed as a required user flow. An explicit “定位到我” action invokes AMap precise geolocation. On success, the resulting normalized city selects the matching province and city, clears the district restriction, shows a user marker, and computes GCJ-02 straight-line distance to each coordinate-bearing store.

If precise location is denied or times out, IP city lookup may select an approximate province/city pair, and the user can always use the cascading controls manually. Without a precise coordinate the page shows the selected-region store list without distance values and uses a deterministic name/address order. User coordinates remain in component memory and are never included in application API requests, logs, database rows, or persistent browser storage.

### 8. Keep map and list synchronized while isolating failures

Desktop uses a map/list split within the existing `max-w-6xl` content width; mobile stacks a bounded-height map above a naturally scrolling list. Selecting a marker selects and reveals its card; selecting a card centers/highlights its marker. The city heading reports the filtered official store count, not cabinet count.

Failure states are independent:

- Wahlap failure: show the snapshot with a visible fallback badge.
- AMap load failure: preserve city selection and address list, replacing only the map with a retryable error state.
- Precise location failure: preserve manual city browsing and omit distance labels.
- Missing geocode: show the store address with a “距离待更新” state and no marker.

### 9. Hand navigation off through documented provider URIs

Each coordinate-bearing store card exposes one “去导航” action that expands provider choices. AMap uses its HTTPS navigation URI with `callnative=1`; Baidu Maps uses its client direction scheme with `coord_type=gcj02`; Tencent Maps uses its HTTPS route-plan URI. Longitude/latitude ordering follows each provider's documented format, and the store name is passed only as the destination label.

The provider choices use compact official marks downloaded from each provider's own map domain, bundled locally, and shown beside the provider names solely to identify the navigation destination. They are not used as the site's primary mark or as an endorsement claim.

Tencent's URI requires a browser key in `referer`, so that choice is enabled only when `VITE_TENCENT_MAP_KEY` is configured. Missing-coordinate stores do not expose the action. The site does not calculate routes or receive navigation results.

## Risks / Trade-offs

- [Risk] Wahlap may change its undocumented public response or withdraw access. → Validate strictly, set a short timeout, expose data source state, and retain the enriched snapshot.
- [Risk] Address geocoding can resolve a mall or district centroid rather than the actual arcade entrance. → Preserve the official address, store the geocode match level, review low-quality results during refresh, and label distance as straight-line/approximate.
- [Risk] The checked-in snapshot becomes stale between refreshes. → Show `snapshotAt`, keep live names/addresses when available, and make refresh repeatable rather than hiding staleness.
- [Risk] A stale coordinate could be attached after a store moves. → Require both `placeId` and address hash to match; changed addresses lose their old coordinate until re-geocoded.
- [Risk] PGLite data is lost on local/server restart when `DATABASE_URL` is absent. → Treat the committed snapshot as the baseline and require persistent Postgres/Neon for production cache updates.
- [Risk] Precise location can feel invasive. → Require an explicit user action, explain its purpose, keep coordinates in memory only, and preserve full manual-city functionality.
- [Risk] Production AMap proxy behavior differs from local plaintext setup. → Test both modes and fail the map independently from the store list.
- [Risk] A map client is not installed or an embedded browser blocks app wake-up. → Use provider-supported URI entry points, keep web fallback where the provider offers it, and leave the store address visible for manual use.
- [Risk] Provider marks could be mistaken for sponsorship. → Keep them small, retain explicit provider text, bundle unmodified official assets, and preserve the site's non-affiliation statement.

## Migration Plan

1. Add environment-variable documentation, AMap dependencies, the geocode-cache migration, and server-side credential validation without committing values.
2. Add and test the Wahlap parser, geocode-cache service, refresh command, and location API.
3. Run the refresh command against the current official list, inspect failures/match levels, and commit the enriched snapshot.
4. Add `/find`, map/list interactions, responsive states, and the footer disclaimer update.
5. Run typecheck, lint/tests, forced-upstream-failure tests, and desktop/mobile browser verification before deployment.
6. For self-hosting, migrate the old static Nginx setup to the complete Nitro Node `.output/`, apply the optional persistent-database migration, configure build-time and runtime environment variables, run the service under systemd behind Nginx, then verify live and snapshot paths.

Rollback removes the `/find` route and location API from traffic and restores the previous footer sentence. The additive cache table may remain unused; no existing application data needs transformation or deletion.

## Open Questions

None blocking. Automated scheduling of the refresh command can be proposed separately after the manual refresh cadence is understood.
