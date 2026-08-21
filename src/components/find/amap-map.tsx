import { LocateFixed, MapPin, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  EMPTY_DETECTED_REGION,
  FINDER_DEFAULT_CENTER,
  FINDER_DEFAULT_ZOOM,
  FINDER_LOCATION_RADIUS_METERS,
  detectedRegionFromAmapResult,
  detectedRegionFromGeocoderCallback,
  detectedRegionHasProvinceCity,
  parseAmapPosition,
  resolveLocateDetectedRegion,
  reverseGeocodeViaAmapProxy,
  type DetectedRegion,
  type EnrichedLocation,
} from "@/lib/locations/model";
import {
  REGION_VIEWPORT_MAX_ZOOM,
  REGION_VIEWPORT_PADDING,
  SINGLE_STORE_VIEWPORT_ZOOM,
  decideRegionViewport,
  shouldPanToSelectedStore,
  storeMapPoints,
  type StoreMapPoint,
} from "@/lib/locations/map-viewport";

type Position = readonly [number, number];

type AmapMapProps = {
  stores: EnrichedLocation[];
  regionKey: string;
  selectedPlaceId: string | null;
  userPosition: Position | null;
  locateRequest: number;
  onSelect: (placeId: string) => void;
  onLocateSuccess: (position: Position, region: DetectedRegion) => void;
  onLocateError: (message: string) => void;
};

type AmapRuntime = Record<string, any>;

declare global {
  interface Window {
    _AMapSecurityConfig?: { serviceHost: string };
  }
}

function bearMarkerContent(size: number, selected = false): string {
  return `<div style="width:${size}px;height:${size}px;border-radius:999px;overflow:hidden;background:white;border:2px solid white;box-shadow:${selected ? "0 0 0 3px #ff8eb8,0 7px 20px rgba(74,53,96,.42)" : "0 5px 14px rgba(74,53,96,.34)"}"><img src="/dila-bear.png" alt="" style="display:block;width:100%;height:100%;object-fit:cover" /></div>`;
}

const markerContent = bearMarkerContent(34);
const selectedMarkerContent = bearMarkerContent(44, true);
const userMarkerContent =
  '<div style="width:22px;height:22px;border-radius:999px;background:#4ec9c0;border:5px solid white;box-shadow:0 6px 18px rgba(74,53,96,.35)"></div>';

function fitUserViewport(
  map: any,
  runtime: AmapRuntime,
  position: Position,
): void {
  const [longitude, latitude] = position;
  const latitudeDelta = FINDER_LOCATION_RADIUS_METERS / 111_320;
  const longitudeDelta =
    FINDER_LOCATION_RADIUS_METERS /
    (111_320 * Math.cos((latitude * Math.PI) / 180));
  map.setBounds(
    new runtime.Bounds(
      new runtime.LngLat(longitude - longitudeDelta, latitude - latitudeDelta),
      new runtime.LngLat(longitude + longitudeDelta, latitude + latitudeDelta),
    ),
    false,
    [36, 36, 36, 36],
  );
}

function fitToStorePoints(
  map: any,
  runtime: AmapRuntime,
  markers: any[],
  points: StoreMapPoint[],
  immediately: boolean,
): void {
  if (points.length === 0) return;
  if (points.length === 1) {
    map.setZoomAndCenter(
      SINGLE_STORE_VIEWPORT_ZOOM,
      points[0].lnglat,
      immediately,
    );
    return;
  }
  if (typeof map.setFitView === "function" && markers.length > 0) {
    map.setFitView(
      markers,
      immediately,
      [...REGION_VIEWPORT_PADDING],
      REGION_VIEWPORT_MAX_ZOOM,
    );
    return;
  }
  const lngs = points.map((point) => point.lnglat[0]);
  const lats = points.map((point) => point.lnglat[1]);
  map.setBounds(
    new runtime.Bounds(
      new runtime.LngLat(Math.min(...lngs), Math.min(...lats)),
      new runtime.LngLat(Math.max(...lngs), Math.max(...lats)),
    ),
    immediately,
    [...REGION_VIEWPORT_PADDING],
  );
}

function detachOverlay(ref: { current: any }) {
  try {
    ref.current?.setMap?.(null);
  } catch {
    // AMap overlays can already be detached when the map or plugin reloads.
  }
  ref.current = null;
}

function withGeocoder(
  runtime: AmapRuntime,
  onReady: (Geocoder: (new (...args: any[]) => any) | null) => void,
) {
  if (typeof runtime.Geocoder === "function") {
    onReady(runtime.Geocoder);
    return;
  }
  if (typeof runtime.plugin !== "function") {
    onReady(null);
    return;
  }
  try {
    runtime.plugin(["AMap.Geocoder"], () => {
      onReady(typeof runtime.Geocoder === "function" ? runtime.Geocoder : null);
    });
  } catch {
    onReady(null);
  }
}

function reverseGeocodeRegion(
  runtime: AmapRuntime,
  position: Position,
  onDone: (region: DetectedRegion) => void,
) {
  withGeocoder(runtime, (Geocoder) => {
    if (!Geocoder) {
      onDone(EMPTY_DETECTED_REGION);
      return;
    }
    try {
      const geocoder = new Geocoder({
        city: "全国",
        radius: 1_000,
        extensions: "base",
      });
      const location =
        typeof runtime.LngLat === "function"
          ? new runtime.LngLat(position[0], position[1])
          : position;
      geocoder.getAddress(
        location,
        (status: string, result: Record<string, any>) => {
          onDone(detectedRegionFromGeocoderCallback(status, result));
        },
      );
    } catch {
      onDone(EMPTY_DETECTED_REGION);
    }
  });
}

function detachStoreMarkers(ref: { current: Map<string, any> }) {
  for (const marker of ref.current.values()) {
    try {
      marker?.setMap?.(null);
    } catch {
      // AMap markers can already be detached when the map reloads.
    }
  }
  ref.current.clear();
}

function syncStoreMarkers(
  map: any,
  runtime: AmapRuntime,
  current: Map<string, any>,
  points: StoreMapPoint[],
  onSelect: (placeId: string) => void,
): { markers: any[]; staleIds: string[] } {
  const nextIds = new Set(points.map((point) => point.placeId));
  const staleIds: string[] = [];
  for (const placeId of current.keys()) {
    if (!nextIds.has(placeId)) staleIds.push(placeId);
  }

  const markers = points.map((point) => {
    const existing = current.get(point.placeId);
    if (existing) return existing;
    const marker = new runtime.Marker({
      map,
      position: point.lnglat,
      content: markerContent,
      offset: new runtime.Pixel(-17, -17),
      zIndex: 100,
    });
    marker.on("click", () => onSelect(point.placeId));
    current.set(point.placeId, marker);
    return marker;
  });

  return { markers, staleIds };
}

export function AmapMap({
  stores,
  regionKey,
  selectedPlaceId,
  userPosition,
  locateRequest,
  onSelect,
  onLocateSuccess,
  onLocateError,
}: AmapMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const storeMarkersRef = useRef(new Map<string, any>());
  const selectedMarkerRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);
  const onSelectRef = useRef(onSelect);
  const onLocateSuccessRef = useRef(onLocateSuccess);
  const onLocateErrorRef = useRef(onLocateError);
  const handledLocateRequest = useRef(0);
  const fittedRegionKeyRef = useRef<string | null>(null);
  const previousSelectedPlaceIdRef = useRef<string | null>(null);
  const [runtime, setRuntime] = useState<AmapRuntime | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  onSelectRef.current = onSelect;
  onLocateSuccessRef.current = onLocateSuccess;
  onLocateErrorRef.current = onLocateError;

  useEffect(() => {
    let cancelled = false;
    const key = import.meta.env.VITE_AMAP_KEY?.trim();
    if (!key) {
      setError("地图尚未配置，请先设置 VITE_AMAP_KEY");
      return;
    }

    setError(null);
    setRuntime(null);
    setMapReady(false);
    fittedRegionKeyRef.current = null;
    previousSelectedPlaceIdRef.current = null;
    let readyFallback: number | NodeJS.Timeout | undefined;
    window._AMapSecurityConfig = {
      serviceHost: `${window.location.origin}/_AMapService`,
    };
    import("@amap/amap-jsapi-loader")
      .then((loader) => {
        if (cancelled) return null;
        if (retry > 0) {
          (loader as typeof loader & { reset?: () => void }).reset?.();
        }
        return loader.load({
          key,
          version: "2.0",
          plugins: [
            "AMap.Scale",
            "AMap.ToolBar",
            "AMap.Geolocation",
            "AMap.Geocoder",
          ],
        });
      })
      .then((AMap) => {
        if (cancelled || !containerRef.current || !AMap) return;
        const map = new AMap.Map(containerRef.current, {
          center: [...FINDER_DEFAULT_CENTER],
          zoom: FINDER_DEFAULT_ZOOM,
          viewMode: "2D",
          mapStyle: "amap://styles/whitesmoke",
        });
        const markReady = () => {
          if (cancelled) return;
          window.clearTimeout(readyFallback);
          setMapReady(true);
        };
        map.on("complete", markReady);
        readyFallback = window.setTimeout(markReady, 400);
        map.addControl(new AMap.Scale());
        map.addControl(new AMap.ToolBar({ position: "RB", liteStyle: true }));
        mapRef.current = map;
        setRuntime(AMap);
      })
      .catch(() => {
        if (!cancelled) setError("地图加载失败，机厅列表仍可正常使用");
      });

    return () => {
      cancelled = true;
      window.clearTimeout(readyFallback);
      detachStoreMarkers(storeMarkersRef);
      detachOverlay(selectedMarkerRef);
      detachOverlay(userMarkerRef);
      mapRef.current?.destroy?.();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [retry]);

  useEffect(() => {
    const map = mapRef.current;
    if (!runtime || !map || !mapReady) return;
    try {
      const points = storeMapPoints(stores);
      const { markers, staleIds } = syncStoreMarkers(
        map,
        runtime,
        storeMarkersRef.current,
        points,
        (placeId) => onSelectRef.current(placeId),
      );
      const decision = decideRegionViewport({
        mapReady: true,
        pointCount: points.length,
        regionKey,
        fittedRegionKey: fittedRegionKeyRef.current,
      });
      if (decision.action === "ack") {
        fittedRegionKeyRef.current = regionKey;
      } else if (decision.action === "fit") {
        fitToStorePoints(map, runtime, markers, points, decision.immediately);
        fittedRegionKeyRef.current = regionKey;
      }
      for (const placeId of staleIds) {
        const marker = storeMarkersRef.current.get(placeId);
        try {
          marker?.setMap?.(null);
        } catch {
          // AMap markers can already be detached when the region changes.
        }
        storeMarkersRef.current.delete(placeId);
      }
      setError(null);
    } catch {
      setError("地图机厅标记渲染失败，机厅列表仍可正常使用");
    }
  }, [mapReady, regionKey, runtime, stores]);

  useEffect(() => {
    const map = mapRef.current;
    if (!runtime || !map || !mapReady) return;
    try {
      detachOverlay(selectedMarkerRef);
      const store = stores.find((item) => item.placeId === selectedPlaceId);
      const previousSelectedPlaceId = previousSelectedPlaceIdRef.current;
      previousSelectedPlaceIdRef.current = selectedPlaceId;
      if (!store || store.longitude === null || store.latitude === null) return;
      selectedMarkerRef.current = new runtime.Marker({
        map,
        position: [store.longitude, store.latitude],
        content: selectedMarkerContent,
        offset: new runtime.Pixel(-22, -22),
        zIndex: 200,
      });
      if (shouldPanToSelectedStore(selectedPlaceId, previousSelectedPlaceId)) {
        map.setZoomAndCenter(
          Math.max(map.getZoom(), SINGLE_STORE_VIEWPORT_ZOOM),
          [store.longitude, store.latitude],
          false,
        );
      }
    } catch {
      setError("地图机厅定位失败，机厅列表仍可正常使用");
    }
  }, [mapReady, runtime, selectedPlaceId, stores]);

  useEffect(() => {
    const map = mapRef.current;
    if (!runtime || !map || !mapReady) return;
    try {
      detachOverlay(userMarkerRef);
      if (!userPosition) return;
      userMarkerRef.current = new runtime.Marker({
        map,
        position: userPosition,
        content: userMarkerContent,
        offset: new runtime.Pixel(-11, -11),
        zIndex: 220,
      });
      fitUserViewport(map, runtime, userPosition);
    } catch {
      setError("地图定位标记显示失败，地址列表仍可正常使用");
    }
  }, [mapReady, runtime, userPosition]);

  useEffect(() => {
    if (!error || locateRequest <= handledLocateRequest.current) return;
    handledLocateRequest.current = locateRequest;
    onLocateErrorRef.current("地图服务暂不可用，无法获取精确位置");
  }, [error, locateRequest]);

  useEffect(() => {
    if (
      !runtime ||
      !mapRef.current ||
      !mapReady ||
      locateRequest <= handledLocateRequest.current
    )
      return;
    handledLocateRequest.current = locateRequest;
    try {
      const geolocation = new runtime.Geolocation({
        enableHighAccuracy: true,
        timeout: 10_000,
        needAddress: true,
        showMarker: false,
        showCircle: false,
        panToLocation: true,
        zoomToAccuracy: true,
      });
      geolocation.getCurrentPosition(
        (status: string, result: Record<string, any>) => {
          if (status !== "complete" || !result.position) {
            onLocateErrorRef.current("定位失败，请检查浏览器权限或稍后重试");
            return;
          }
          const position = parseAmapPosition(result.position);
          if (!position) {
            onLocateErrorRef.current("定位结果无效，请稍后重试");
            return;
          }
          const currentMap = mapRef.current;
          if (!currentMap) return;
          fitUserViewport(currentMap, runtime, position);
          const fromResult = detectedRegionFromAmapResult(result);
          let settled = false;
          let finishing = false;
          const finish = (region: DetectedRegion) => {
            if (settled) return;
            settled = true;
            onLocateSuccessRef.current(position, region);
          };
          // Always reverse-geocode the GPS point. Geolocation `needAddress`
          // can report another city in the same province (珠海 vs 番禺).
          let timeout = 0;
          const finishFromGpsReverse = (gpsReverse: DetectedRegion) => {
            if (finishing || settled) return;
            finishing = true;
            window.clearTimeout(timeout);
            void (async () => {
              const serverReverse = detectedRegionHasProvinceCity(gpsReverse)
                ? EMPTY_DETECTED_REGION
                : await reverseGeocodeViaAmapProxy(position, {
                    key: import.meta.env.VITE_AMAP_KEY?.trim() ?? "",
                  });
              finish(
                resolveLocateDetectedRegion({
                  gpsReverse,
                  geolocation: fromResult,
                  serverReverse,
                }),
              );
            })();
          };
          timeout = window.setTimeout(
            () => finishFromGpsReverse(EMPTY_DETECTED_REGION),
            8_000,
          );
          reverseGeocodeRegion(runtime, position, finishFromGpsReverse);
        },
      );
    } catch {
      onLocateErrorRef.current("地图定位服务初始化失败，请稍后重试");
    }
  }, [locateRequest, mapReady, runtime]);

  return (
    <div className="relative h-[340px] overflow-hidden rounded-2xl bg-white/70 sm:h-[420px] lg:h-[620px]">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="舞萌DX机厅地图"
      />
      {!runtime && !error ? (
        <div className="absolute inset-0 grid place-items-center bg-white/80 text-sm text-muted">
          <span className="inline-flex items-center gap-2">
            <MapPin className="size-4 animate-pulse text-pink" />
            正在加载地图…
          </span>
        </div>
      ) : null}
      {error ? (
        <div className="absolute inset-0 grid place-items-center bg-white/90 p-6 text-center">
          <div>
            <LocateFixed className="mx-auto size-8 text-faint" />
            <p className="mt-3 text-sm font-medium text-ink">{error}</p>
            <Button
              className="mt-4"
              size="sm"
              variant="secondary"
              onClick={() => setRetry((v) => v + 1)}
            >
              <RefreshCw className="size-4" />
              重试地图
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
