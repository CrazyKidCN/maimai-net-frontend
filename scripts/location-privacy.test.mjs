import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const finderSource = await readFile(
  new URL("../src/components/find/location-finder.tsx", import.meta.url),
  "utf8",
);
const mapSource = await readFile(
  new URL("../src/components/find/amap-map.tsx", import.meta.url),
  "utf8",
);
const routeSource = await readFile(
  new URL("../src/routes/find.tsx", import.meta.url),
  "utf8",
);

test("finder fetches store data with GET and does not persist or upload user coordinates", () => {
  assert.match(
    finderSource,
    /fetch\(locationUrl\(selectedProvince, selectedCity, selectedDistrict\),\s*\{/u,
  );
  assert.match(finderSource, /fetch\("\/api\/location-provinces",/u);
  assert.match(
    finderSource,
    /fetch\(locationCitiesUrl\(selectedProvince\),\s*\{/u,
  );
  assert.match(
    finderSource,
    /fetch\(locationDistrictsUrl\(selectedProvince, selectedCity\),\s*\{/u,
  );
  assert.doesNotMatch(finderSource, /\/api\/location-regions/u);
  assert.doesNotMatch(
    `${finderSource}\n${mapSource}`,
    /localStorage|sessionStorage|sendBeacon/u,
  );
  assert.doesNotMatch(finderSource, /body:\s*JSON\.stringify/u);
});

test("finder uses the requested locate copy, bear markers, and five-kilometer viewport", () => {
  assert.match(finderSource, /"定位当前位置"/u);
  assert.match(routeSource, /点击“定位当前位置”，一键查找距离您最近的机台/u);
  assert.match(mapSource, /src="\/dila-bear\.png"/u);
  assert.doesNotMatch(mapSource, /MarkerCluster/u);
  assert.match(mapSource, /syncStoreMarkers\(/u);
  assert.match(mapSource, /FINDER_LOCATION_RADIUS_METERS/u);
  assert.match(mapSource, /fitUserViewport\(currentMap, runtime, position\)/u);
});

test("finder keeps a city selected and fits the map to the chosen region", () => {
  assert.match(finderSource, /regionViewportKey\(/u);
  assert.match(finderSource, /resolveCitySelection\(/u);
  assert.match(mapSource, /decideRegionViewport\(/u);
  assert.match(mapSource, /setFitView/u);
  assert.doesNotMatch(
    mapSource,
    /renderedInitialStoreSet|shouldAdjustViewport|DistrictSearch|fitAdministrativeBoundaries/u,
  );
});
