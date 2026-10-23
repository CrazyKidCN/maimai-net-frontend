/**
 * TanStack Start SSR (`executeRouter`) returns HTTP 500 with this exact JSON
 * body when Accept is neither `text/html` nor the catch-all MIME type.
 * Scanners send `Accept: application/json`, which produced the ~49B 5xx
 * responses.
 */
export const HTML_ONLY_SSR_ERROR_BODY =
  '{"error":"Only HTML requests are supported here"}';

const HTML_ACCEPT_PREFIXES = ["*/*", "text/html"] as const;
const SAFE_METHODS = new Set(["GET", "HEAD"]);

export function acceptsHtmlSsr(acceptHeader: string | null): boolean {
  const accept = acceptHeader || "*/*";
  return HTML_ACCEPT_PREFIXES.some((mimeType) =>
    accept.split(",").some((part) => part.trim().startsWith(mimeType)),
  );
}

export function requestForHtmlSsr(request: Request): Request {
  if (acceptsHtmlSsr(request.headers.get("Accept"))) {
    return request;
  }

  const headers = new Headers(request.headers);
  headers.set("Accept", "text/html");

  const init: RequestInit & { duplex?: "half" } = {
    method: request.method,
    headers,
    redirect: request.redirect,
    signal: request.signal,
  };

  if (request.body) {
    init.body = request.body;
    init.duplex = "half";
  }

  return new Request(request.url, init);
}

export function clientNotFoundResponse(): Response {
  return new Response("Not Found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

function isJsonHttpError(response: Response, status: number): boolean {
  if (response.status !== status) return false;
  const contentType = response.headers.get("content-type") ?? "";
  return contentType.includes("application/json");
}

function isSuccessfulHtml(response: Response): boolean {
  if (response.status < 200 || response.status >= 300) return false;
  const contentType = response.headers.get("content-type") ?? "";
  return contentType.includes("text/html");
}

function discardBody(response: Response): void {
  if (!response.body || response.bodyUsed) return;
  void response.body.cancel();
}

/**
 * Map Start's HTML-only SSR 500 and method fallthrough HTML pages to 404.
 * JSON APIs, redirects, AMap proxy responses, and real HTML pages on GET/HEAD
 * are left unchanged.
 */
export async function mapSsrFallbackToClientError(
  request: Request,
  response: Response,
): Promise<Response> {
  if (isJsonHttpError(response, 500)) {
    const body = await response.text();
    if (body === HTML_ONLY_SSR_ERROR_BODY) {
      return clientNotFoundResponse();
    }
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }

  const method = request.method.toUpperCase();
  if (!SAFE_METHODS.has(method) && isSuccessfulHtml(response)) {
    discardBody(response);
    return clientNotFoundResponse();
  }

  return response;
}
