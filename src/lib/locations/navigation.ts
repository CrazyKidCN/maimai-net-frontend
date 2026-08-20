import type { EnrichedLocation } from "./model.ts";

export type MapNavigationLinks = {
  amap: string;
  baidu: string;
  tencent: string | null;
};

export function buildMapNavigationLinks(
  store: EnrichedLocation & { longitude: number; latitude: number },
  tencentMapKey?: string,
): MapNavigationLinks {
  const { longitude, latitude, arcadeName } = store;

  const amap = new URL("https://uri.amap.com/navigation");
  amap.searchParams.set("from", "");
  amap.searchParams.set("to", `${longitude},${latitude},${arcadeName}`);
  amap.searchParams.set("mode", "car");
  amap.searchParams.set("policy", "0");
  amap.searchParams.set("src", "maimai-net.cn");
  amap.searchParams.set("coordinate", "gaode");
  amap.searchParams.set("callnative", "1");

  const baidu = new URL("baidumap://map/direction");
  baidu.searchParams.set("origin", "我的位置");
  baidu.searchParams.set(
    "destination",
    `latlng:${latitude},${longitude}|name:${arcadeName}`,
  );
  baidu.searchParams.set("mode", "driving");
  baidu.searchParams.set("coord_type", "gcj02");
  baidu.searchParams.set("src", "webapp.crazykid.maimai-net");

  const key = tencentMapKey?.trim();
  const tencent = key
    ? new URL("https://apis.map.qq.com/uri/v1/routeplan")
    : null;
  if (tencent) {
    tencent.searchParams.set("type", "drive");
    tencent.searchParams.set("from", "我的位置");
    tencent.searchParams.set("fromcoord", "CurrentLocation");
    tencent.searchParams.set("to", arcadeName);
    tencent.searchParams.set("tocoord", `${latitude},${longitude}`);
    tencent.searchParams.set("policy", "0");
    tencent.searchParams.set("referer", key as string);
  }

  return {
    amap: amap.toString(),
    baidu: baidu.toString(),
    tencent: tencent?.toString() ?? null,
  };
}
