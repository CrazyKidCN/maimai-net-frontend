import { LocateFixed, MapPin, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { EnrichedLocation } from "@/lib/locations/model";

type Position = readonly [number, number];

type AmapMapProps = {
  stores: EnrichedLocation[];
  selectedPlaceId: string | null;
  userPosition: Position | null;
  locateRequest: number;
  onSelect: (placeId: string) => void;
  onIpCity: (city: string) => void;
  onLocateSuccess: (position: Position, city: string | null) => void;
  onLocateError: (message: string) => void;
};

type AmapRuntime = Record<string, any>;

declare global {
  interface Window {
    _AMapSecurityConfig?: { serviceHost: string };
  }
}

const markerContent =
  '<div style="width:18px;height:18px;border-radius:999px;background:#ff8eb8;border:3px solid white;box-shadow:0 4px 12px rgba(74,53,96,.3)"></div>';
const selectedMarkerContent =
  '<div style="width:28px;height:28px;border-radius:999px;background:#f06a9c;border:5px solid white;box-shadow:0 6px 18px rgba(74,53,96,.38)"></div>';
const userMarkerContent =
  '<div style="width:22px;height:22px;border-radius:999px;background:#4ec9c0;border:5px solid white;box-shadow:0 6px 18px rgba(74,53,96,.35)"></div>';

function detachOverlay(ref: { current: any }) {
  try {
    ref.current?.setMap?.(null);
  } catch {
    // AMap overlays can already be detached when the map or plugin reloads.
  }
  ref.current = null;
}

export function AmapMap({
  stores,
  selectedPlaceId,
  userPosition,
  locateRequest,
  onSelect,
  onIpCity,
  onLocateSuccess,
  onLocateError,
}: AmapMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const clusterRef = useRef<any>(null);
  const selectedMarkerRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);
  const onSelectRef = useRef(onSelect);
  const onIpCityRef = useRef(onIpCity);
  const onLocateSuccessRef = useRef(onLocateSuccess);
  const onLocateErrorRef = useRef(onLocateError);
  const handledLocateRequest = useRef(0);
  const [runtime, setRuntime] = useState<AmapRuntime | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  onSelectRef.current = onSelect;
  onIpCityRef.current = onIpCity;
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
            "AMap.CitySearch",
            "AMap.Geolocation",
            "AMap.MarkerCluster",
          ],
        });
      })
      .then((AMap) => {
        if (cancelled || !containerRef.current || !AMap) return;
        const map = new AMap.Map(containerRef.current, {
          center: [104.195397, 35.86166],
          zoom: 4,
          viewMode: "2D",
          mapStyle: "amap://styles/whitesmoke",
        });
        map.addControl(new AMap.Scale());
        map.addControl(new AMap.ToolBar({ position: "RB", liteStyle: true }));
        mapRef.current = map;
        setRuntime(AMap);

        new AMap.CitySearch().getLocalCity(
          (status: string, result: { city?: unknown }) => {
            if (status === "complete" && typeof result.city === "string") {
              onIpCityRef.current(result.city);
            }
          },
        );
      })
      .catch(() => {
        if (!cancelled) setError("地图加载失败，门店列表仍可正常使用");
      });

    return () => {
      cancelled = true;
      detachOverlay(clusterRef);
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
      detachOverlay(clusterRef);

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
        const cluster = new runtime.MarkerCluster(map, points, {
          gridSize: 54,
          renderMarker: (context: { marker: any }) => {
            context.marker.setContent(markerContent);
            context.marker.setOffset(new runtime.Pixel(-9, -9));
          },
        });
        cluster.on(
          "click",
          (event: { clusterData?: Array<{ placeId?: string }> }) => {
            const point =
              event.clusterData?.length === 1
                ? event.clusterData[0]
                : undefined;
            if (point?.placeId) onSelectRef.current(point.placeId);
          },
        );
        clusterRef.current = cluster;

        if (points.length === 1) {
          map.setZoomAndCenter(14, points[0].lnglat);
        } else if (bounds) {
          map.setBounds(bounds, false, [56, 44, 56, 44]);
        }
      }
      setError(null);
    } catch {
      setError("地图门店标记渲染失败，地址列表仍可正常使用");
    }
  }, [runtime, stores]);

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
        offset: new runtime.Pixel(-14, -14),
        zIndex: 200,
      });
      map.setZoomAndCenter(Math.max(map.getZoom(), 14), [
        store.longitude,
        store.latitude,
      ]);
    } catch {
      setError("地图门店定位失败，地址列表仍可正常使用");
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
    } catch {
      setError("地图定位标记显示失败，地址列表仍可正常使用");
    }
  }, [runtime, userPosition]);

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
          const component = result.addressComponent as
            { city?: unknown; province?: unknown } | undefined;
          const city =
            typeof component?.city === "string" && component.city
              ? component.city
              : typeof component?.province === "string"
                ? component.province
                : null;
          onLocateSuccessRef.current([lng, lat], city);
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
        aria-label="舞萌DX门店地图"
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
