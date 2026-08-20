import { LocateFixed, MapPin, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  FINDER_DEFAULT_CENTER,
  FINDER_DEFAULT_ZOOM,
  FINDER_LOCATION_RADIUS_METERS,
  type DetectedRegion,
  type EnrichedLocation,
} from "@/lib/locations/model";

type Position = readonly [number, number];

type AdministrativeRegion = {
  province: string;
  city: string;
  district: string;
};

type AmapMapProps = {
  stores: EnrichedLocation[];
  selectedPlaceId: string | null;
  userPosition: Position | null;
  locateRequest: number;
  region: AdministrativeRegion;
  regionFocusRequest: number;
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

function boundaryPosition(value: any): Position | null {
  const longitude = Number(value?.getLng?.() ?? value?.lng ?? value?.[0]);
  const latitude = Number(value?.getLat?.() ?? value?.lat ?? value?.[1]);
  return Number.isFinite(longitude) && Number.isFinite(latitude)
    ? [longitude, latitude]
    : null;
}

function fitAdministrativeBoundaries(
  map: any,
  runtime: AmapRuntime,
  boundaries: unknown,
): void {
  const positions: Position[] = [];
  const visit = (value: any) => {
    const position = boundaryPosition(value);
    if (position) positions.push(position);
    else if (Array.isArray(value)) value.forEach(visit);
  };
  visit(boundaries);
  if (!positions.length) return;

  map.setBounds(
    new runtime.Bounds(
      new runtime.LngLat(
        Math.min(...positions.map(([longitude]) => longitude)),
        Math.min(...positions.map(([, latitude]) => latitude)),
      ),
      new runtime.LngLat(
        Math.max(...positions.map(([longitude]) => longitude)),
        Math.max(...positions.map(([, latitude]) => latitude)),
      ),
    ),
    false,
    [48, 48, 48, 48],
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

function detachStoreMarkers(ref: { current: any[] }) {
  for (const marker of ref.current) {
    try {
      marker?.setMap?.(null);
    } catch {
      // AMap markers can already be detached when the map reloads.
    }
  }
  ref.current = [];
}

export function AmapMap({
  stores,
  selectedPlaceId,
  userPosition,
  locateRequest,
  region,
  regionFocusRequest,
  onSelect,
  onLocateSuccess,
  onLocateError,
}: AmapMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const storeMarkersRef = useRef<any[]>([]);
  const selectedMarkerRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);
  const onSelectRef = useRef(onSelect);
  const onLocateSuccessRef = useRef(onLocateSuccess);
  const onLocateErrorRef = useRef(onLocateError);
  const handledLocateRequest = useRef(0);
  const handledRegionFocusRequest = useRef(0);
  const latestRegionFocusRequest = useRef(regionFocusRequest);
  const renderedInitialStoreSet = useRef(false);
  const [runtime, setRuntime] = useState<AmapRuntime | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  onSelectRef.current = onSelect;
  onLocateSuccessRef.current = onLocateSuccess;
  onLocateErrorRef.current = onLocateError;
  latestRegionFocusRequest.current = regionFocusRequest;

  useEffect(() => {
    let cancelled = false;
    const key = import.meta.env.VITE_AMAP_KEY?.trim();
    if (!key) {
      setError("地图尚未配置，请先设置 VITE_AMAP_KEY");
      return;
    }

    setError(null);
    setRuntime(null);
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
            "AMap.DistrictSearch",
          ],
        });
      })
      .then((AMap) => {
        if (cancelled || !containerRef.current || !AMap) return;
        renderedInitialStoreSet.current = false;
        const map = new AMap.Map(containerRef.current, {
          center: FINDER_DEFAULT_CENTER,
          zoom: FINDER_DEFAULT_ZOOM,
          viewMode: "2D",
          mapStyle: "amap://styles/whitesmoke",
        });
        map.addControl(new AMap.Scale());
        map.addControl(new AMap.ToolBar({ position: "RB", liteStyle: true }));
        mapRef.current = map;
        handledRegionFocusRequest.current = 0;
        setRuntime(AMap);
      })
      .catch(() => {
        if (!cancelled) setError("地图加载失败，机厅列表仍可正常使用");
      });

    return () => {
      cancelled = true;
      detachStoreMarkers(storeMarkersRef);
      detachOverlay(selectedMarkerRef);
      detachOverlay(userMarkerRef);
      mapRef.current?.destroy?.();
      mapRef.current = null;
    };
  }, [retry]);

  useEffect(() => {
    const map = mapRef.current;
    if (!runtime || !map) return;
    try {
      detachStoreMarkers(storeMarkersRef);

      const points = stores
        .filter(
          (
            store,
          ): store is EnrichedLocation & {
            longitude: number;
            latitude: number;
          } => store.longitude !== null && store.latitude !== null,
        )
        .map((store) => ({
          lnglat: [store.longitude, store.latitude] as [number, number],
          placeId: store.placeId,
        }));

      if (points.length > 0) {
        const shouldAdjustViewport =
          renderedInitialStoreSet.current &&
          regionFocusRequest === 0 &&
          userPosition === null;
        renderedInitialStoreSet.current = true;
        const bounds =
          points.length > 1
            ? new runtime.Bounds(
                new runtime.LngLat(
                  Math.min(...points.map((point) => point.lnglat[0])),
                  Math.min(...points.map((point) => point.lnglat[1])),
                ),
                new runtime.LngLat(
                  Math.max(...points.map((point) => point.lnglat[0])),
                  Math.max(...points.map((point) => point.lnglat[1])),
                ),
              )
            : null;
        storeMarkersRef.current = points.map((point) => {
          const marker = new runtime.Marker({
            map,
            position: point.lnglat,
            content: markerContent,
            offset: new runtime.Pixel(-17, -17),
            zIndex: 100,
          });
          marker.on("click", () => onSelectRef.current(point.placeId));
          return marker;
        });

        if (shouldAdjustViewport) {
          if (points.length === 1) {
            map.setZoomAndCenter(14, points[0].lnglat);
          } else if (bounds) {
            map.setBounds(bounds, false, [56, 44, 56, 44]);
          }
        }
      }
      setError(null);
    } catch {
      setError("地图机厅标记渲染失败，地址列表仍可正常使用");
    }
  }, [regionFocusRequest, runtime, stores, userPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (!runtime || !map) return;
    try {
      detachOverlay(selectedMarkerRef);
      const store = stores.find((item) => item.placeId === selectedPlaceId);
      if (!store || store.longitude === null || store.latitude === null) return;
      selectedMarkerRef.current = new runtime.Marker({
        map,
        position: [store.longitude, store.latitude],
        content: selectedMarkerContent,
        offset: new runtime.Pixel(-22, -22),
        zIndex: 200,
      });
      map.setZoomAndCenter(Math.max(map.getZoom(), 14), [
        store.longitude,
        store.latitude,
      ]);
    } catch {
      setError("地图机厅定位失败，地址列表仍可正常使用");
    }
  }, [runtime, selectedPlaceId, stores]);

  useEffect(() => {
    const map = mapRef.current;
    if (!runtime || !map) return;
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
  }, [runtime, userPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (
      !runtime ||
      !map ||
      !region.city.trim() ||
      regionFocusRequest <= handledRegionFocusRequest.current
    )
      return;

    handledRegionFocusRequest.current = regionFocusRequest;
    const level = region.district ? "district" : "city";
    const keyword = region.district
      ? `${region.city}${region.district}`
      : region.city;
    try {
      const search = new runtime.DistrictSearch({
        subdistrict: 0,
        extensions: "all",
        level,
      });
      search.search(keyword, (status: string, result: Record<string, any>) => {
        if (
          status !== "complete" ||
          latestRegionFocusRequest.current !== regionFocusRequest
        )
          return;
        fitAdministrativeBoundaries(map, runtime, result?.districtList?.[0]?.boundaries);
      });
    } catch {
      // Administrative boundaries are an enhancement; markers and list stay usable.
    }
  }, [region, regionFocusRequest, runtime]);

  useEffect(() => {
    if (!error || locateRequest <= handledLocateRequest.current) return;
    handledLocateRequest.current = locateRequest;
    onLocateErrorRef.current("地图服务暂不可用，无法获取精确位置");
  }, [error, locateRequest]);

  useEffect(() => {
    if (
      !runtime ||
      !mapRef.current ||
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
          const lng = Number(result.position.getLng?.() ?? result.position.lng);
          const lat = Number(result.position.getLat?.() ?? result.position.lat);
          if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
            onLocateErrorRef.current("定位结果无效，请稍后重试");
            return;
          }
          const currentMap = mapRef.current;
          if (!currentMap) return;
          const position: Position = [lng, lat];
          fitUserViewport(currentMap, runtime, position);
          const component = result.addressComponent as
            | { city?: unknown; province?: unknown; district?: unknown }
            | undefined;
          const text = (value: unknown) =>
            typeof value === "string" && value.trim() ? value.trim() : null;
          onLocateSuccessRef.current(position, {
            province: text(component?.province),
            city: text(component?.city) ?? text(component?.province),
            district: text(component?.district),
          });
        },
      );
    } catch {
      onLocateErrorRef.current("地图定位服务初始化失败，请稍后重试");
    }
  }, [locateRequest, runtime]);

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
