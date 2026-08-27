import {
  hasAmapWebServiceKey,
  readAmapWebServiceKey,
} from "./env.server.ts";
import {
  EMPTY_DETECTED_REGION,
  detectedRegionFromAmapResult,
  type DetectedRegion,
} from "./model.ts";

const AMAP_REGEO_URL = "https://restapi.amap.com/v3/geocode/regeo";

export type LocationRegeoDependencies = {
  webServiceKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

function parseCoordinate(value: string | null, min: number, max: number): number | null {
  if (value == null || !value.trim()) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

export async function reverseGeocodeWithWebServiceKey(
  position: readonly [number, number],
  dependencies: LocationRegeoDependencies = {},
): Promise<DetectedRegion> {
  const key = (
    dependencies.webServiceKey ??
    (hasAmapWebServiceKey() ? readAmapWebServiceKey() : "")
  ).trim();
  if (!key) return EMPTY_DETECTED_REGION;

  const target = new URL(AMAP_REGEO_URL);
  target.searchParams.set("location", `${position[0]},${position[1]}`);
  target.searchParams.set("extensions", "base");
  target.searchParams.set("output", "JSON");
  target.searchParams.set("key", key);

  try {
    const response = await (dependencies.fetchImpl ?? fetch)(target, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(dependencies.timeoutMs ?? 8_000),
    });
    if (!response.ok) return EMPTY_DETECTED_REGION;
    const payload: unknown = await response.json();
    const record =
      payload && typeof payload === "object"
        ? (payload as Record<string, unknown>)
        : null;
    if (!record) return EMPTY_DETECTED_REGION;
    const status = record.status;
    if (status !== "1" && status !== 1) return EMPTY_DETECTED_REGION;
    return detectedRegionFromAmapResult(record);
  } catch {
    return EMPTY_DETECTED_REGION;
  }
}

export async function handleLocationRegeo(
  request: Request,
  dependencies: LocationRegeoDependencies = {},
): Promise<Response> {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { "cache-control": "no-store" },
    });
  }

  const url = new URL(request.url);
  const longitude = parseCoordinate(url.searchParams.get("longitude"), -180, 180);
  const latitude = parseCoordinate(url.searchParams.get("latitude"), -90, 90);
  if (longitude == null || latitude == null) {
    return Response.json(
      { error: "longitude and latitude are required" },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }

  const region = await reverseGeocodeWithWebServiceKey(
    [longitude, latitude],
    dependencies,
  );
  return Response.json(region, {
    headers: { "cache-control": "no-store" },
  });
}
