## 1. Configuration and persistence foundation

- [x] 1.1 Add the AMap JS API loader/type dependencies and document `VITE_AMAP_KEY`, `AMAP_SECURITY_JSCODE`, and `AMAP_WEB_SERVICE_KEY` using placeholder values only.
- [x] 1.2 Add a Postgres-compatible migration for `maidx_location_geocode`, including address hash, normalized administrative fields, coordinates, geocode status, attempt timestamps, and retry cooldown fields.
- [x] 1.3 Add server-only environment validation and tests proving that the Web Service key and JS security code are never returned by application endpoints.

## 2. Store ingestion and geocode cache

- [x] 2.1 Define Wahlap raw-record, enriched-location, and API-response schemas and implement validation for non-empty required fields.
- [x] 2.2 Implement deterministic source-address hashing and merge precedence across database cache, enriched snapshot, and uncached live records, with tests for matching and changed addresses.
- [x] 2.3 Implement the persistent geocode-cache repository, including successful-result reuse, address-change invalidation, failure recording, and cooldown enforcement for Neon and PGLite.
- [x] 2.4 Implement the server-only AMap Web Service geocoder with bounded concurrency, timeouts, response validation, match-level preservation, and credential-safe errors.
- [x] 2.5 Add an explicit refresh command that fetches Wahlap data, reuses valid cached/snapshot coordinates, geocodes only eligible missing or changed addresses, persists results, and exports a deterministic enriched snapshot.
- [x] 2.6 Run the initial refresh against the current official dataset, inspect missing or low-quality matches, and commit `src/data/maidx-locations.snapshot.json` with a snapshot timestamp and no credentials.

## 3. Same-origin location and AMap services

- [x] 3.1 Add `GET /api/locations` with a bounded Wahlap timeout, schema validation, cache/snapshot coordinate merge, explicit `live`/`snapshot` source metadata, and suitable cache headers.
- [x] 3.2 Add automated API tests covering valid live data, timeout, malformed/empty upstream data, snapshot fallback, changed-address coordinate invalidation, and uncached-store visibility.
- [x] 3.3 Implement and document the production same-origin AMap `serviceHost` proxy path so the JS security code remains server-side, while keeping any plaintext development mode explicit and isolated.
- [x] 3.4 Verify the production client bundle and location API responses contain neither `AMAP_SECURITY_JSCODE` nor `AMAP_WEB_SERVICE_KEY` values.

## 4. Finder page behavior

- [x] 4.1 Add `src/routes/find.tsx` with existing `SiteHeader`/`SiteFooter`, source status, city controls, explicit locate action, responsive map/list regions, and route-specific loading/empty/error states.
- [x] 4.2 Implement normalized city selection, official store counting, deterministic non-location ordering, GCJ-02 straight-line distance formatting, nearest-first sorting, and missing-coordinate-last behavior with unit tests.
- [x] 4.3 Implement a client-only AMap component that lazy-loads required plugins, renders clustered current-city markers, highlights selection, synchronizes marker/card activation, and destroys map resources on unmount.
- [x] 4.4 Implement the explicit precise-location flow, IP-city/manual-city fallback, user marker, denied/timeout messaging, and tests proving user coordinates are not persisted or sent to application APIs.
- [x] 4.5 Preserve the address list when AMap fails, expose retryable map failure independently, and display live stores without coordinates as “距离待更新” without a marker.
- [x] 4.6 Update only the shared footer disclaimer text to cover public song and store data while preserving its layout, styling, and non-affiliation statement.
- [x] 4.7 Add a per-store navigation action using official AMap, Baidu Maps, and Tencent Maps URI formats, preserving GCJ-02 coordinate semantics and requiring Tencent's browser key before enabling that option.
- [x] 4.8 Change the finder eyebrow copy to `FIND A MAIMAIDX` and add “附近mai” beside “主页” in the shared header and footer navigation.
- [x] 4.9 Replace the single city selector with province/city/district cascading controls, including all-city district behavior, detected-city synchronization, and missing-district retention.
- [x] 4.10 Add focused tests for cascading administrative filtering and verify responsive header/control layout without horizontal overflow.
- [x] 4.11 Replace generic navigation icons with locally bundled official provider marks, update the store-data disclaimer, and set the `/find` page heading to `查找附近的舞萌DX`.
- [x] 4.12 Set the `/find` and `/database` browser titles to their requested `maimai-net.cn`-suffixed values.
- [x] 4.13 Set the `/random` browser title to `舞萌DX国服歌曲随机器 - maimai-net.cn`.

## 5. Verification

- [x] 5.1 Run focused unit/API tests plus the full typecheck, lint, and existing test suite; resolve only failures caused by this change.
- [ ] 5.2 Perform desktop and mobile browser verification for manual city browsing, successful location and nearest-first ordering, marker/list synchronization, location denial, missing geocode, and responsive overflow.
- [x] 5.3 Force Wahlap failure and AMap load failure separately and verify dated snapshot fallback and list-only degradation remain usable.
- [x] 5.4 Build the production bundle, verify `/find` is generated by TanStack routing without manually editing `src/routeTree.gen.ts`, and scan built/source artifacts for the two server-only AMap credential values.
- [x] 5.5 Update the self-hosted deployment guide for migration from static Nginx hosting to the complete Nitro Node output, including build/runtime environment separation, optional database migration, systemd, Nginx, and smoke checks.
