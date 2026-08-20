## ADDED Requirements

### Requirement: Find page composition

The system SHALL provide a responsive `/find` page that reuses the existing site header, footer, visual tokens, and glass-card presentation, with a compact “附近mai” link beside “主页” in both shared navigation areas.

#### Scenario: User opens the finder

- **WHEN** a user navigates to `/find`
- **THEN** the browser title is `查找附近的舞萌DX - maimai-net.cn`, the page heading is `查找附近的舞萌DX`, and the system displays the existing header and footer around a find-specific map, controls, source status, and store list

#### Scenario: User opens the finder on a narrow viewport

- **WHEN** the viewport is mobile-sized
- **THEN** the system stacks a bounded-height map above a naturally scrolling store list without horizontal overflow

### Requirement: Official store semantics

The system SHALL display store names, addresses, and filtered store counts from Wahlap-compatible data, SHALL label that data as coming from Wahlap's official interface for reference only, and SHALL NOT represent the number of records as a per-store cabinet count.

#### Scenario: A city has matching stores

- **WHEN** the selected city contains validated location records
- **THEN** the page displays the number of stores and each store's official name and address

#### Scenario: Cabinet count is unavailable

- **WHEN** the upstream record contains no cabinet-count field
- **THEN** the page labels the aggregate as store count and does not infer a cabinet count

### Requirement: Related page title consistency

The system SHALL identify the song database and randomizer pages with the site name in their browser titles.

#### Scenario: User opens the song database

- **WHEN** a user navigates to `/database`
- **THEN** the browser title is `舞萌DX国服歌曲数据库 - maimai-net.cn`

#### Scenario: User opens the song randomizer

- **WHEN** a user navigates to `/random`
- **THEN** the browser title is `舞萌DX国服歌曲随机器 - maimai-net.cn`

### Requirement: Validated live data with snapshot fallback

The system SHALL fetch store data through a same-origin API, validate the required Wahlap-compatible fields, and return an enriched checked-in snapshot when the upstream request fails, times out, is empty, or is structurally invalid.

#### Scenario: Live data is valid

- **WHEN** the Wahlap endpoint returns a non-empty valid record array
- **THEN** the location API returns the live store metadata with `source` set to `live`

#### Scenario: Live data is unavailable

- **WHEN** the Wahlap request fails, times out, returns an empty array, or fails schema validation
- **THEN** the location API returns the enriched snapshot with `source` set to `snapshot` and includes its snapshot timestamp

#### Scenario: Snapshot data is active

- **WHEN** the page receives a response whose source is `snapshot`
- **THEN** the page visibly indicates that a dated offline backup is being displayed

### Requirement: Enriched coordinate snapshot

The system SHALL keep a checked-in location snapshot containing the official store identity and address plus normalized city, administrative code, longitude, latitude, and snapshot timestamp for every successfully geocoded store.

#### Scenario: Database cache is empty

- **WHEN** a valid live store has the same `placeId` and source-address hash as an enriched snapshot entry
- **THEN** the location API reuses the snapshot coordinate without calling AMap geocoding

#### Scenario: Upstream data is completely unavailable

- **WHEN** the page is served from the snapshot
- **THEN** city filtering, coordinate-bearing markers, and store addresses remain usable

### Requirement: Persistent quota-safe geocoding

The system SHALL persist AMap Web Service geocoding results by `placeId` and source-address hash and SHALL perform bulk geocoding only through an explicit server-side refresh operation.

#### Scenario: Unchanged address is already cached

- **WHEN** refresh processes a store with a successful cache row whose `placeId` and address hash match
- **THEN** the system reuses the stored city and coordinates without issuing another geocoding request

#### Scenario: New store appears

- **WHEN** refresh processes a store without a matching cache or snapshot coordinate
- **THEN** the system geocodes the official address once and persists a successful result before exporting the refreshed snapshot

#### Scenario: Existing store changes address

- **WHEN** a store's `placeId` matches but its source-address hash changes
- **THEN** the system does not reuse the old coordinate and attempts geocoding for the new address

#### Scenario: Geocoding fails

- **WHEN** AMap cannot produce an acceptable geocode for a store
- **THEN** the system records the failure and retry time and does not retry before the configured cooldown expires

#### Scenario: User traffic loads live uncached data

- **WHEN** the live response contains a new or changed store that has not been refreshed
- **THEN** the store remains visible by name and address without request-triggered bulk geocoding, marker, or distance

### Requirement: Cascading administrative browsing

The system SHALL allow users to filter stores through province, city, and district controls derived from enriched administrative fields, while retaining an all-city district option.

#### Scenario: User selects a province and city

- **WHEN** a user chooses a province and then one of its cities
- **THEN** the city and district options cascade to valid children and the map, list, and heading display that city's store count

#### Scenario: User selects a district

- **WHEN** a user chooses a district or county under the selected city
- **THEN** the map, list, and heading display only stores normalized to that district or county

#### Scenario: User selects all districts

- **WHEN** the district control is set to the all-city option
- **THEN** all stores in the selected city remain visible, including records without a normalized district

### Requirement: Shared finder navigation

The system SHALL expose the finder as “附近mai” immediately after “主页” in both the shared header and footer page links.

#### Scenario: User uses shared navigation

- **WHEN** a user activates “附近mai” from the header or footer
- **THEN** the system navigates to `/find` and indicates the active header item on that route

### Requirement: Explicit and private user location

The system SHALL request precise location only after an explicit user action and SHALL keep the resulting user coordinate in browser memory without sending it to application APIs, logs, database storage, or persistent browser storage.

#### Scenario: User requests and grants location

- **WHEN** the user activates the locate control and precise location succeeds
- **THEN** the page selects the normalized current city, displays a user-position marker, and enables distance sorting

#### Scenario: User has not requested location

- **WHEN** the page first loads
- **THEN** the browser does not present a precise-location permission prompt automatically

#### Scenario: User denies location

- **WHEN** precise-location permission is denied or times out
- **THEN** the page preserves IP-city/manual-city browsing, displays no fabricated precise distances, and explains that precise sorting is unavailable

### Requirement: Straight-line distance ordering

The system SHALL calculate GCJ-02 straight-line distance between the precise user position and each coordinate-bearing store in the selected city and SHALL label the result as straight-line or approximate distance.

#### Scenario: Stores have coordinates

- **WHEN** precise user location and selected-city store coordinates are available
- **THEN** coordinate-bearing stores are ordered nearest to farthest with consistently formatted distance values

#### Scenario: Some stores lack coordinates

- **WHEN** precise user location is available but one or more selected-city stores have no current coordinate
- **THEN** coordinate-bearing stores remain sorted first and missing-coordinate stores appear afterward with a “distance pending” state

#### Scenario: Precise location is unavailable

- **WHEN** no precise user coordinate exists
- **THEN** the page omits distance values and uses deterministic store-name/address ordering

### Requirement: Synchronized map and list

The system SHALL synchronize map markers and store cards and SHALL cluster dense marker sets for readable interaction.

#### Scenario: User selects a store card

- **WHEN** the user activates a coordinate-bearing store card
- **THEN** the map centers on and highlights the corresponding marker

#### Scenario: User selects a marker

- **WHEN** the user activates a store marker
- **THEN** the corresponding store card becomes selected and is revealed in the list

#### Scenario: Markers are dense

- **WHEN** multiple selected-city markers overlap at the current zoom level
- **THEN** the map presents them through marker clustering rather than indistinguishable overlapping markers

### Requirement: Independent failure states

The system SHALL keep store discovery usable when AMap or precise location fails and SHALL clearly distinguish map, location, upstream-data, and missing-geocode failures.

#### Scenario: AMap fails to load

- **WHEN** the AMap JS API cannot initialize
- **THEN** the page replaces the map with a retryable error state while preserving source status, city selection, store count, names, and addresses

#### Scenario: Store lacks a geocode

- **WHEN** a validated store record has no current coordinate
- **THEN** the list still shows its official name and address and marks its distance as pending without rendering a marker

### Requirement: Credential isolation

The system SHALL keep the AMap Web Service key and JS API security code out of source-controlled files, client responses, client bundles, snapshots, fixtures, and logs.

#### Scenario: Browser loads the map

- **WHEN** the production browser initializes AMap
- **THEN** it receives only the public JS API key and same-origin service host and does not receive the Web Service key or JS API security code

#### Scenario: Server performs geocoding

- **WHEN** the refresh operation calls AMap Web Service geocoding
- **THEN** it reads the Web Service key from server environment configuration without logging or returning it

### Requirement: Accurate public-data disclaimer

The system SHALL preserve the footer's existing layout and styling while describing the site as indexing public song and store data.

#### Scenario: Footer is rendered after the change

- **WHEN** any page renders the shared footer
- **THEN** the disclaimer mentions public song and store data and preserves the existing non-affiliation statement

### Requirement: External map navigation handoff

The system SHALL offer one navigation action for every coordinate-bearing store and SHALL let the user choose AMap, Baidu Maps, or Tencent Maps using each provider's documented URI format and the stored GCJ-02 destination coordinate.

#### Scenario: User chooses a map client

- **WHEN** a user opens a store's navigation action and chooses an enabled provider
- **THEN** the system identifies AMap, Baidu Maps, and Tencent Maps with compact locally bundled official provider marks and labels, and attempts to open the chosen provider with the selected store name and coordinate as the driving destination

#### Scenario: Store has no coordinate

- **WHEN** a store is still waiting for geocoding
- **THEN** the system does not offer a navigation action with a guessed destination

#### Scenario: Tencent browser key is absent

- **WHEN** `VITE_TENCENT_MAP_KEY` is not configured
- **THEN** the Tencent Maps option is visibly unavailable instead of emitting an invalid official URI

### Requirement: Self-hosted Node deployment guidance

The system SHALL document that the complete Nitro Node output, rather than only its public assets, is required on a self-hosted server and SHALL separate build-time public configuration from runtime secrets.

#### Scenario: Operator migrates from a static Nginx deployment

- **WHEN** the operator deploys this change to a self-hosted server
- **THEN** the deployment guide instructs them to build the `node-server` preset, run the complete `.output/` under systemd, reverse proxy all paths through Nginx, keep `AMAP_SECURITY_JSCODE` in runtime configuration, and run database migrations only when persistent Postgres is configured
