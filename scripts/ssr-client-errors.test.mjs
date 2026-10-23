import assert from "node:assert/strict";
import test from "node:test";

import {
  HTML_ONLY_SSR_ERROR_BODY,
  acceptsHtmlSsr,
  clientNotFoundResponse,
  mapSsrFallbackToClientError,
  requestForHtmlSsr,
} from "../src/lib/ssr-client-errors.ts";

test("Accept matching Start's HTML SSR gate is allowed", () => {
  assert.equal(acceptsHtmlSsr(null), true);
  assert.equal(acceptsHtmlSsr(""), true);
  assert.equal(acceptsHtmlSsr("*/*"), true);
  assert.equal(acceptsHtmlSsr("text/html"), true);
  assert.equal(acceptsHtmlSsr("text/html;q=0.9,application/xml;q=0.8"), true);
  assert.equal(
    acceptsHtmlSsr("application/json, text/plain, */*"),
    true,
  );
});

test("JSON-only Accept is rejected by the HTML SSR gate", () => {
  assert.equal(acceptsHtmlSsr("application/json"), false);
  assert.equal(acceptsHtmlSsr("application/json, text/plain"), false);
});

test("JSON-only Accept is rewritten so Start SSR does not 500", () => {
  const original = new Request("https://maimai-net.cn/find", {
    headers: { accept: "application/json" },
  });
  const rewritten = requestForHtmlSsr(original);
  assert.notEqual(rewritten, original);
  assert.equal(rewritten.headers.get("accept"), "text/html");
  assert.equal(original.headers.get("accept"), "application/json");
});

test("HTML-capable Accept leaves the request object unchanged", () => {
  const original = new Request("https://maimai-net.cn/find", {
    headers: { accept: "text/html,application/xhtml+xml" },
  });
  assert.equal(requestForHtmlSsr(original), original);
});

test("Start HTML-only SSR 500 becomes 404", async () => {
  const request = new Request("https://maimai-net.cn/actuator", {
    headers: { accept: "application/json" },
  });
  const mapped = await mapSsrFallbackToClientError(
    request,
    new Response(HTML_ONLY_SSR_ERROR_BODY, {
      status: 500,
      headers: { "content-type": "application/json" },
    }),
  );
  assert.equal(mapped.status, 404);
  assert.equal(await mapped.text(), "Not Found");
});

test("unrelated JSON 500s are preserved", async () => {
  const request = new Request("https://maimai-net.cn/api/locations");
  const mapped = await mapSsrFallbackToClientError(
    request,
    new Response(JSON.stringify({ error: "boom" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    }),
  );
  assert.equal(mapped.status, 500);
  assert.deepEqual(await mapped.json(), { error: "boom" });
});

test("nonsensical methods that fell through to HTML SSR become 404", async () => {
  const request = new Request("https://maimai-net.cn/", { method: "POST" });
  const mapped = await mapSsrFallbackToClientError(
    request,
    new Response("<html>home</html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
  );
  assert.equal(mapped.status, 404);
});

test("GET HTML pages and JSON APIs stay as-is", async () => {
  const page = await mapSsrFallbackToClientError(
    new Request("https://maimai-net.cn/find"),
    new Response("<html>find</html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
  );
  assert.equal(page.status, 200);
  assert.equal(await page.text(), "<html>find</html>");

  const api = await mapSsrFallbackToClientError(
    new Request("https://maimai-net.cn/api/locations"),
    new Response(JSON.stringify({ error: "province and city are required" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    }),
  );
  assert.equal(api.status, 400);

  const authPost = await mapSsrFallbackToClientError(
    new Request("https://maimai-net.cn/api/auth/ok", { method: "POST" }),
    new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
  assert.equal(authPost.status, 200);

  const redirect = await mapSsrFallbackToClientError(
    new Request("https://maimai-net.cn/api/auth/callback", { method: "POST" }),
    Response.redirect("https://maimai-net.cn/", 302),
  );
  assert.equal(redirect.status, 302);

  const amap = await mapSsrFallbackToClientError(
    new Request("https://maimai-net.cn/_AMapService/nope"),
    new Response("Not Found", { status: 404 }),
  );
  assert.equal(amap.status, 404);
});

test("client 404 helper stays tiny and non-5xx", async () => {
  const response = clientNotFoundResponse();
  assert.equal(response.status, 404);
  const body = await response.text();
  assert.equal(body, "Not Found");
  assert.ok(Buffer.byteLength(body) < 64);
});
