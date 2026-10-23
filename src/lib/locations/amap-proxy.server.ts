import {
  readAmapSecurityJsCode,
  readAmapWebServiceKey,
} from "./env.server.ts";

const PROXY_PREFIX = "/_AMapService/";

type AmapProxyDependencies = {
  fetchImpl?: typeof fetch;
  securityCode?: string;
  webServiceKey?: string;
  timeoutMs?: number;
};

/**
 * restapi.amap.com / webapi.amap.com are Web 服务 endpoints. The browser
 * Loader still sends `VITE_AMAP_KEY` (Web端 JS API); forwarding that value as
 * `key` yields 10009 USERKEY_PLAT_NOMATCH. Replace it with
 * `AMAP_WEB_SERVICE_KEY` and keep injecting `AMAP_SECURITY_JSCODE`. Drop any
 * client-supplied jscode.
 */
function createTargetUrl(
  requestUrl: URL,
  securityCode: string,
  webServiceKey: string,
): URL | null {
  if (!requestUrl.pathname.startsWith(PROXY_PREFIX)) return null;
  const targetPath = requestUrl.pathname.slice(PROXY_PREFIX.length);
  if (!/^(v3|v4)\//u.test(targetPath)) return null;

  const isCustomMap =
    targetPath === "v4/map/styles" || targetPath.startsWith("v4/map/styles/");
  const target = new URL(
    `https://${isCustomMap ? "webapi.amap.com" : "restapi.amap.com"}/${targetPath}`,
  );
  requestUrl.searchParams.forEach((value, key) => {
    if (key === "jscode" || key === "key") return;
    target.searchParams.append(key, value);
  });
  target.searchParams.set("key", webServiceKey);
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

function redactSecrets(body: string, secrets: readonly string[]): string {
  let redacted = body;
  for (const secret of secrets) {
    if (secret) redacted = redacted.split(secret).join("[redacted]");
  }
  return redacted;
}

/**
 * AMap JS keys check Referer (and Origin) against the domain whitelist.
 * Official nginx `proxy_pass` forwards the browser headers; a reconstructed
 * fetch that only sends `accept` makes restapi.amap.com return 10006
 * INVALID_USER_DOMAIN. Copy incoming values as-is; never synthesize a site
 * Referer for callers that omitted one.
 */
function createUpstreamHeaders(request: Request): Headers {
  const headers = new Headers();
  headers.set("accept", request.headers.get("accept") ?? "application/json");
  for (const name of ["origin", "referer", "user-agent"] as const) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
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
  const webServiceKey = dependencies.webServiceKey ?? readAmapWebServiceKey();
  const target = createTargetUrl(
    new URL(request.url),
    securityCode,
    webServiceKey,
  );
  if (!target) return new Response("Not Found", { status: 404 });

  try {
    const upstream = await (dependencies.fetchImpl ?? fetch)(target, {
      headers: createUpstreamHeaders(request),
      signal: AbortSignal.timeout(dependencies.timeoutMs ?? 8_000),
    });
    const body = redactSecrets(await upstream.text(), [
      securityCode,
      webServiceKey,
    ]);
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
