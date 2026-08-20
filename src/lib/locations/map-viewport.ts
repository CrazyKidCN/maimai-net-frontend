import type { EnrichedLocation, RegionFilter } from "./model.ts";

export const REGION_VIEWPORT_PADDING = [56, 44, 56, 44] as const;
export const SINGLE_STORE_VIEWPORT_ZOOM = 14;
export const REGION_VIEWPORT_MAX_ZOOM = 16;

export function regionViewportKey(region: RegionFilter): string {
  return [
    region.province.trim(),
    region.city.trim(),
    region.district?.trim() ?? "",
  ].join("|");
}

export type StoreMapPoint = {
  placeId: string;
  lnglat: [number, number];
};

export function storeMapPoints(stores: EnrichedLocation[]): StoreMapPoint[] {
  return stores
    .filter(
      (
        store,
      ): store is EnrichedLocation & { longitude: number; latitude: number } =>
        store.longitude !== null && store.latitude !== null,
    )
    .map((store) => ({
      placeId: store.placeId,
      lnglat: [store.longitude, store.latitude],
    }));
}

export type RegionViewportDecision =
  | { action: "none" }
  | { action: "ack" }
  | { action: "fit"; immediately: boolean };

export function decideRegionViewport(input: {
  mapReady: boolean;
  pointCount: number;
  regionKey: string;
  fittedRegionKey: string | null;
}): RegionViewportDecision {
  if (!input.mapReady) return { action: "none" };
  if (input.fittedRegionKey === null) return { action: "ack" };
  if (input.fittedRegionKey === input.regionKey) return { action: "none" };
  if (input.pointCount === 0) return { action: "none" };
  return { action: "fit", immediately: false };
}

export function shouldPanToSelectedStore(
  selectedPlaceId: string | null,
  previousSelectedPlaceId: string | null,
): boolean {
  return (
    selectedPlaceId !== null && selectedPlaceId !== previousSelectedPlaceId
  );
}
