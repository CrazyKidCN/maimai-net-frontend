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
const modelSource = await readFile(
  new URL("../src/lib/locations/model.ts", import.meta.url),
  "utf8",
);
const regeoSource = await readFile(
  new URL("../src/lib/locations/regeo.server.ts", import.meta.url),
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
    /fetch\(locationCitiesUrl\(province\),\s*\{/u,
  );
  assert.match(
    finderSource,
    /fetch\(locationDistrictsUrl\(selectedProvince, selectedCity\),\s*\{/u,
  );
  assert.doesNotMatch(finderSource, /\/api\/location-regions/u);
  assert.doesNotMatch(
    `${finderSource}\n${mapSource}\n${modelSource}\n${regeoSource}`,
    /localStorage|sessionStorage|sendBeacon/u,
  );
  assert.doesNotMatch(finderSource, /body:\s*JSON\.stringify/u);
  assert.match(modelSource, /method:\s*"GET"/u);
  assert.doesNotMatch(modelSource, /body:\s*JSON\.stringify/u);
  assert.doesNotMatch(regeoSource, /body:\s*JSON\.stringify/u);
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
  assert.match(finderSource, /syncFinderCityAfterLocate\(/u);
  assert.match(finderSource, /regionAfterLocate\(/u);
  assert.match(mapSource, /detectedRegionFromAmapResult\(/u);
  assert.match(mapSource, /resolveLocateDetectedRegion\(/u);
  assert.match(mapSource, /reverseGeocodeViaServer\(/u);
  assert.match(mapSource, /reverseGeocodeRegion\(/u);
  assert.match(modelSource, /\/api\/location-regeo/u);
  assert.doesNotMatch(modelSource, /\/_AMapService\/v3\/geocode\/regeo/u);
  assert.doesNotMatch(mapSource, /VITE_AMAP_KEY[\s\S]{0,80}location-regeo/u);
  assert.match(mapSource, /import\.meta\.env\.VITE_AMAP_KEY/u);
  assert.match(mapSource, /serviceHost:\s*`\$\{window\.location\.origin\}\/_AMapService`/u);
  assert.doesNotMatch(mapSource, /AMAP_WEB_SERVICE_KEY|AMAP_SECURITY_JSCODE/u);
  assert.match(regeoSource, /cache-control": "no-store"/u);
  assert.match(regeoSource, /https:\/\/restapi\.amap\.com\/v3\/geocode\/regeo/u);
  assert.match(mapSource, /geocoder\.getAddress\(\s*position,/u);
  assert.doesNotMatch(mapSource, /shouldReverseGeocode\(/u);
  assert.match(mapSource, /AMap\.Geocoder/u);
  assert.match(mapSource, /city:\s*"全国"/u);
  assert.match(mapSource, /runtime\.plugin/u);
  assert.match(finderSource, /provinces:\s*provinces\?\.provinces/u);
  assert.doesNotMatch(finderSource, /cities:\s*activeCities/u);
  assert.match(
    finderSource,
    /selectedCity &&\s*normalizeCityName\(city\) !== normalizeCityName\(selectedCity\)/u,
  );
  assert.match(finderSource, /机厅列表/u);
  assert.doesNotMatch(finderSource, /机厅地址/u);
  assert.doesNotMatch(finderSource, /if \(\(!data \|\| !provinces/u);
  assert.match(mapSource, /decideRegionViewport\(/u);
  assert.match(mapSource, /setFitView/u);
  assert.match(mapSource, /FINDER_DEFAULT_CENTER/u);
  assert.match(mapSource, /FINDER_DEFAULT_ZOOM/u);
  assert.doesNotMatch(mapSource, /initialMapCenter/u);
  assert.doesNotMatch(
    mapSource,
    /renderedInitialStoreSet|shouldAdjustViewport|DistrictSearch|fitAdministrativeBoundaries/u,
  );
});
