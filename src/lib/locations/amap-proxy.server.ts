import { readAmapSecurityJsCode } from "./env.server.ts";

const PROXY_PREFIX = "/_AMapService/";

type AmapProxyDependencies = {
  fetchImpl?: typeof fetch;
  securityCode?: string;
  timeoutMs?: number;
};

function createTargetUrl(requestUrl: URL, securityCode: string): URL | null {
  if (!requestUrl.pathname.startsWith(PROXY_PREFIX)) return null;
  const targetPath = requestUrl.pathname.slice(PROXY_PREFIX.length);
  if (!/^(v3|v4)\//u.test(targetPath)) return null;

  const isCustomMap =
    targetPath === "v4/map/styles" || targetPath.startsWith("v4/map/styles/");
  const target = new URL(
    `https://${isCustomMap ? "webapi.amap.com" : "restapi.amap.com"}/${targetPath}`,
  );
  requestUrl.searchParams.forEach((value, key) => {
    if (key !== "jscode") target.searchParams.append(key, value);
  });
  target.searchParams.set("jscode", securityCode);
  return target;
}

function safeResponseHeaders(upstream: Response): Headers {
  const headers = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set(
    "cache-control",
    upstream.headers.get("cache-control") ?? "private, max-age=60",
  );
  return headers;
}

export async function handleAmapServiceProxy(
  request: Request,
  dependencies: AmapProxyDependencies = {},
): Promise<Response> {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const securityCode = dependencies.securityCode ?? readAmapSecurityJsCode();
  const target = createTargetUrl(new URL(request.url), securityCode);
  if (!target) return new Response("Not Found", { status: 404 });

  try {
    const upstream = await (dependencies.fetchImpl ?? fetch)(target, {
      headers: { accept: request.headers.get("accept") ?? "application/json" },
      signal: AbortSignal.timeout(dependencies.timeoutMs ?? 8_000),
    });
    const body = (await upstream.text()).split(securityCode).join("[redacted]");
    return new Response(body, {
      status: upstream.status,
      headers: safeResponseHeaders(upstream),
    });
  } catch {
    return Response.json(
      { error: "AMap service is temporarily unavailable" },
      { status: 502 },
    );
  }
}
