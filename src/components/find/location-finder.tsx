import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Crosshair,
  DatabaseBackup,
  LoaderCircle,
  MapPinned,
  Navigation,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AmapMap } from "@/components/find/amap-map";
import { NavigationMenu } from "@/components/find/navigation-menu";
import { Button } from "@/components/ui/button";
import { regionViewportKey } from "@/lib/locations/map-viewport";
import {
  FINDER_DEFAULT_REGION,
  formatDistance,
  locationApiResponseSchema,
  locationCitiesApiResponseSchema,
  locationDistrictsApiResponseSchema,
  locationProvincesApiResponseSchema,
  normalizeCityName,
  normalizeDistrictName,
  orderStores,
  regionAfterLocate,
  syncFinderCityAfterLocate,
  type DetectedRegion,
  type LocationApiResponse,
  type LocationCitiesApiResponse,
  type LocationDistrictsApiResponse,
  type LocationProvincesApiResponse,
} from "@/lib/locations/model";

type UserPosition = readonly [number, number];
type LocateState = "idle" | "locating" | "success" | "error";

function locationUrl(province: string, city: string, district: string): string {
  const query = new URLSearchParams({ province, city });
  if (district) query.set("district", district);
  return `/api/locations?${query}`;
}

function locationCitiesUrl(province: string): string {
  return `/api/location-cities?${new URLSearchParams({ province })}`;
}

function locationDistrictsUrl(province: string, city: string): string {
  return `/api/location-districts?${new URLSearchParams({ province, city })}`;
}

export function LocationFinder() {
  const [data, setData] = useState<LocationApiResponse | null>(null);
  const [provinces, setProvinces] =
    useState<LocationProvincesApiResponse | null>(null);
  const [cities, setCities] = useState<LocationCitiesApiResponse | null>(null);
  const [districts, setDistricts] =
    useState<LocationDistrictsApiResponse | null>(null);
  const [citiesScope, setCitiesScope] = useState<string | null>(null);
  const [districtsScope, setDistrictsScope] = useState<string | null>(null);
  const [loadedRegionKey, setLoadedRegionKey] = useState<string | null>(null);
  const [locationsError, setLocationsError] = useState<string | null>(null);
  const [regionError, setRegionError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [selectedProvince, setSelectedProvince] = useState<string>(
    FINDER_DEFAULT_REGION.province,
  );
  const [selectedCity, setSelectedCity] = useState<string>(
    FINDER_DEFAULT_REGION.city,
  );
  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    FINDER_DEFAULT_REGION.district,
  );
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [userPosition, setUserPosition] = useState<UserPosition | null>(null);
  const [locateRequest, setLocateRequest] = useState(0);
  const [locateState, setLocateState] = useState<LocateState>("idle");
  const [locateMessage, setLocateMessage] = useState<string | null>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    const controller = new AbortController();
    setRegionError(null);
    fetch("/api/location-provinces", {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return locationProvincesApiResponseSchema.parse(await response.json());
      })
      .then(setProvinces)
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setRegionError("机厅省份列表加载失败，请稍后重试");
      });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    if (!provinces) return;
    const province =
      provinces.provinces.find((item) => item === selectedProvince) ??
      provinces.provinces.find(
        (item) => item === FINDER_DEFAULT_REGION.province,
      ) ??
      provinces.provinces[0];
    if (!province || province === selectedProvince) return;
    setSelectedProvince(province);
    setSelectedCity("");
    setSelectedDistrict("");
  }, [provinces, selectedProvince]);

  useEffect(() => {
    if (!provinces?.provinces.includes(selectedProvince)) return;
    const province = selectedProvince;
    const controller = new AbortController();
    setRegionError(null);
    fetch(locationCitiesUrl(province), {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return locationCitiesApiResponseSchema.parse(await response.json());
      })
      .then((result) => {
        setCities(result);
        setCitiesScope(province);
      })
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setRegionError("机厅城市列表加载失败，请稍后重试");
      });
    return () => controller.abort();
  }, [provinces, reload, selectedProvince]);

  useEffect(() => {
    if (!cities || citiesScope !== selectedProvince) return;
    const city = syncFinderCityAfterLocate(
      cities.cities.map((item) => [item.city, item.label] as const),
      selectedCity,
    );
    if (!city || city === selectedCity) return;
    setSelectedCity(city);
    if (
      selectedCity &&
      normalizeCityName(city) !== normalizeCityName(selectedCity)
    ) {
      setSelectedDistrict("");
    }
  }, [cities, citiesScope, selectedCity, selectedProvince]);

  useEffect(() => {
    if (!cities?.cities.some((item) => item.city === selectedCity)) return;
    if (citiesScope !== selectedProvince) return;
    const scope = `${selectedProvince}|${selectedCity}`;
    const controller = new AbortController();
    setRegionError(null);
    fetch(locationDistrictsUrl(selectedProvince, selectedCity), {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return locationDistrictsApiResponseSchema.parse(await response.json());
      })
      .then((result) => {
        setDistricts(result);
        setDistrictsScope(scope);
      })
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setRegionError("机厅区县列表加载失败，请稍后重试");
      });
    return () => controller.abort();
  }, [cities, citiesScope, selectedCity, selectedProvince]);

  useEffect(() => {
    if (!districts || !selectedDistrict) return;
    if (districtsScope !== `${selectedProvince}|${selectedCity}`) return;
    const matched = districts.districts.find(
      (item) =>
        item === selectedDistrict ||
        normalizeDistrictName(item) === normalizeDistrictName(selectedDistrict),
    );
    if (matched) {
      if (matched !== selectedDistrict) setSelectedDistrict(matched);
      return;
    }
    setSelectedDistrict("");
  }, [districts, districtsScope, selectedCity, selectedDistrict, selectedProvince]);

  useEffect(() => {
    if (!districts || !selectedProvince || !selectedCity) return;
    if (districtsScope !== `${selectedProvince}|${selectedCity}`) return;
    if (
      selectedDistrict &&
      !districts.districts.some(
        (item) =>
          item === selectedDistrict ||
          normalizeDistrictName(item) ===
            normalizeDistrictName(selectedDistrict),
      )
    ) {
      return;
    }
    const requestKey = regionViewportKey({
      province: selectedProvince,
      city: selectedCity,
      district: selectedDistrict,
    });
    const controller = new AbortController();
    setLocationsError(null);
    fetch(locationUrl(selectedProvince, selectedCity, selectedDistrict), {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return locationApiResponseSchema.parse(await response.json());
      })
      .then((result) => {
        setData(result);
        setLoadedRegionKey(requestKey);
      })
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setLocationsError("机厅数据加载失败，请稍后重试");
      });
    return () => controller.abort();
  }, [
    districts,
    districtsScope,
    reload,
    selectedCity,
    selectedDistrict,
    selectedProvince,
  ]);

  const selectedRegionKey = regionViewportKey({
    province: selectedProvince,
    city: selectedCity,
    district: selectedDistrict,
  });
  const activeCities = citiesScope === selectedProvince ? cities : null;
  const city = activeCities?.cities.find((item) => item.city === selectedCity);
  const provinceOptions = (
    provinces?.provinces.length
      ? provinces.provinces
      : [selectedProvince]
  ).map((province) => [province, province] as const);
  const cityOptions = (
    activeCities?.cities ??
    (selectedCity ? [{ city: selectedCity, label: selectedCity }] : [])
  ).map((item) => [item.city, item.label] as const);
  const districtOptions =
    districtsScope === `${selectedProvince}|${selectedCity}`
      ? (districts?.districts ?? [])
      : selectedDistrict
        ? [selectedDistrict]
        : [];
  const visibleStores = useMemo(() => data?.locations ?? [], [data]);
  const listLoading =
    !regionError && !locationsError && loadedRegionKey !== selectedRegionKey;
  const orderedStores = useMemo(
    () => orderStores(visibleStores, userPosition),
    [visibleStores, userPosition],
  );

  useEffect(() => {
    if (
      selectedPlaceId &&
      !visibleStores.some((store) => store.placeId === selectedPlaceId)
    ) {
      setSelectedPlaceId(null);
    }
  }, [selectedPlaceId, visibleStores]);

  const chooseDetectedRegion = (detected: DetectedRegion): boolean => {
    const resolved = regionAfterLocate({
      provinces: provinces?.provinces ?? [],
      cities: cities?.cities.map((item) => [item.city, item.label] as const),
      citiesProvince: citiesScope,
      detected,
    });
    if (!resolved) return false;
    setSelectedProvince(resolved.province);
    setSelectedCity(resolved.city);
    setSelectedDistrict(resolved.district ?? "");
    setSelectedPlaceId(null);
    return true;
  };

  const handleSelect = (placeId: string, reveal = false) => {
    setSelectedPlaceId(placeId);
    if (reveal) {
      requestAnimationFrame(() =>
        cardRefs.current
          .get(placeId)
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
    }
  };

  const selectedCityLabel = city?.label ?? selectedCity ?? "当前城市";
  const selectedRegionLabel = selectedDistrict
    ? `${selectedCityLabel} · ${selectedDistrict}`
    : selectedCityLabel;
  const loadingError = regionError ?? locationsError;

  return (
    <div className="space-y-5">
      <section className="glass rounded-3xl p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {data ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs font-medium text-muted">
                  {data.source === "live" ? (
                    <CheckCircle2 className="size-3.5 text-cyan-deep" />
                  ) : (
                    <DatabaseBackup className="size-3.5 text-pink-deep" />
                  )}
                  {data.source === "live"
                    ? "华立官方实时数据"
                    : "官方数据离线备份"}
                </span>
              ) : null}
              {data?.source === "snapshot" ? (
                <span className="text-xs text-muted">
                  更新于 {new Date(data.snapshotAt).toLocaleDateString("zh-CN")}
                </span>
              ) : null}
            </div>
            <h2 className="mt-3 font-display text-2xl font-extrabold">
              {listLoading
                ? selectedRegionLabel
                : `${selectedRegionLabel} · ${visibleStores.length} 家机厅`}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              机厅数据来自华立科技官方接口，仅供参考
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 min-[520px]:grid-cols-3 lg:shrink-0 lg:grid-cols-[repeat(3,minmax(112px,1fr))_auto]">
            <RegionSelect
              label="选择省份"
              value={selectedProvince}
              options={provinceOptions}
              onChange={(value) => {
                setSelectedProvince(value);
                setSelectedPlaceId(null);
              }}
            />
            <RegionSelect
              label="选择城市"
              value={selectedCity}
              options={cityOptions}
              disabled={!selectedProvince}
              onChange={(value) => {
                setSelectedCity(value);
                setSelectedDistrict("");
                setSelectedPlaceId(null);
              }}
            />
            <RegionSelect
              className="col-span-2 min-[520px]:col-span-1"
              label="选择区县"
              value={selectedDistrict}
              options={districtOptions.map(
                (district) => [district, district] as const,
              )}
              emptyOption="全市"
              disabled={!selectedCity}
              onChange={(value) => {
                setSelectedDistrict(value);
                setSelectedPlaceId(null);
              }}
            />
            <Button
              className="col-span-2 min-[520px]:col-span-3 lg:col-span-1"
              variant="primary"
              disabled={locateState === "locating"}
              onClick={() => {
                setLocateState("locating");
                setLocateMessage(null);
                setLocateRequest((value) => value + 1);
              }}
            >
              {locateState === "locating" ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Crosshair className="size-4" />
              )}
              {locateState === "locating" ? "定位中…" : "定位当前位置"}
            </Button>
          </div>
        </div>

        {locateMessage ? (
          <p
            className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${
              locateState === "success"
                ? "bg-cyan/20 text-deep"
                : "bg-pink/12 text-pink-deep"
            }`}
            role="status"
          >
            <Navigation className="size-3.5 shrink-0" />
            {locateMessage}
          </p>
        ) : null}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,.75fr)]">
        <div className="glass rounded-3xl p-2 shadow-card sm:p-3">
          <AmapMap
            stores={visibleStores}
            regionKey={loadedRegionKey ?? selectedRegionKey}
            selectedPlaceId={selectedPlaceId}
            userPosition={userPosition}
            locateRequest={locateRequest}
            onSelect={(placeId) => handleSelect(placeId, true)}
            onLocateSuccess={(position, region) => {
              setUserPosition(position);
              const applied = chooseDetectedRegion(region);
              setLocateState("success");
              setLocateMessage(
                applied
                  ? "定位成功，已按直线距离由近到远排序"
                  : "定位成功；未能识别省市区，请手动选择后查看附近机厅",
              );
            }}
            onLocateError={(message) => {
              setUserPosition(null);
              setLocateState("error");
              setLocateMessage(`${message}；仍可手动选择省市区查看机厅`);
            }}
          />
        </div>

        <section className="glass min-w-0 rounded-3xl p-3 shadow-card sm:p-4 lg:h-[646px]">
          <div className="flex items-center justify-between px-1 pb-3">
            <h3 className="font-display text-base font-bold">机厅列表</h3>
            <span className="text-xs text-muted">
              {userPosition ? "由近到远" : "按名称排序"}
            </span>
          </div>
          {listLoading ? (
            <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-line bg-white/45 p-5 text-center">
              <div className="text-sm text-muted">
                <LoaderCircle className="mx-auto size-7 animate-spin text-pink" />
                <p className="mt-3">正在整理官方机厅数据…</p>
              </div>
            </div>
          ) : loadingError ? (
            <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-line bg-white/45 p-5 text-center">
              <div>
                <AlertCircle className="mx-auto size-8 text-pink-deep" />
                <p className="mt-3 font-medium">{loadingError}</p>
                <Button
                  className="mt-5"
                  variant="secondary"
                  onClick={() => setReload((v) => v + 1)}
                >
                  重新加载
                </Button>
              </div>
            </div>
          ) : orderedStores.length === 0 ? (
            <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-line bg-white/45 p-5 text-center">
              <div>
                <Building2 className="mx-auto size-7 text-faint" />
                <p className="mt-3 text-sm font-medium">
                  这个地区暂时没有机厅记录
                </p>
                <p className="mt-1 text-xs text-muted">
                  可以切换其他省市区继续查找
                </p>
              </div>
            </div>
          ) : (
            <div className="no-scrollbar space-y-2 lg:max-h-[576px] lg:overflow-y-auto lg:pr-1">
              {orderedStores.map((store, index) => {
                const selected = store.placeId === selectedPlaceId;
                return (
                  <article
                    key={store.placeId}
                    className={`rounded-2xl border p-3 transition sm:p-4 ${
                      selected
                        ? "border-pink bg-white shadow-card-hover"
                        : "border-white/70 bg-white/65 hover:border-pink/45 hover:bg-white/90"
                    }`}
                  >
                    <button
                      ref={(node) => {
                        if (node) cardRefs.current.set(store.placeId, node);
                        else cardRefs.current.delete(store.placeId);
                      }}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleSelect(store.placeId)}
                      className="flex w-full items-start gap-3 text-left"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bg-warm font-display text-xs font-bold text-pink-deep">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-sm font-bold leading-snug text-ink">
                          {store.arcadeName}
                        </span>
                        <span className="mt-1.5 block text-xs leading-relaxed text-muted">
                          {store.address}
                        </span>
                        <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-pink-deep">
                          <Navigation className="size-3" />
                          {store.distanceMeters !== null
                            ? `直线约 ${formatDistance(store.distanceMeters)}`
                            : store.longitude === null
                              ? "距离待更新"
                              : "定位后显示距离"}
                        </span>
                      </span>
                    </button>
                    {store.longitude !== null && store.latitude !== null ? (
                      <NavigationMenu
                        store={{
                          ...store,
                          longitude: store.longitude,
                          latitude: store.latitude,
                        }}
                      />
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function RegionSelect({
  className = "",
  label,
  value,
  options,
  emptyOption,
  disabled = false,
  onChange,
}: {
  className?: string;
  label: string;
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  emptyOption?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className={`relative min-w-0 ${className}`}>
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full appearance-none rounded-full border border-line bg-white/85 px-4 pr-9 text-sm font-medium text-ink outline-none transition focus:border-pink disabled:cursor-not-allowed disabled:opacity-55"
      >
        {emptyOption ? <option value="">{emptyOption}</option> : null}
        {options.map(([key, optionLabel]) => (
          <option key={key} value={key}>
            {optionLabel}
          </option>
        ))}
      </select>
      <MapPinned className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
    </label>
  );
}
