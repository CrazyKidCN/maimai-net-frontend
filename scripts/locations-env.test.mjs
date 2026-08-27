import assert from "node:assert/strict";
import test from "node:test";

import {
  hasAmapSecurityJsCode,
  hasAmapWebServiceKey,
  readAmapSecurityJsCode,
  readAmapWebServiceKey,
} from "../src/lib/locations/env.server.ts";

test("server AMap environment readers require values without echoing secrets", () => {
  const secret = "server-only-secret";
  assert.equal(
    readAmapSecurityJsCode({ AMAP_SECURITY_JSCODE: secret }),
    secret,
  );
  assert.equal(readAmapWebServiceKey({ AMAP_WEB_SERVICE_KEY: secret }), secret);
  assert.equal(hasAmapSecurityJsCode({ AMAP_SECURITY_JSCODE: " " }), false);
  assert.equal(hasAmapWebServiceKey({ AMAP_WEB_SERVICE_KEY: " " }), false);
  assert.equal(hasAmapWebServiceKey({ AMAP_WEB_SERVICE_KEY: secret }), true);

  assert.throws(
    () => readAmapWebServiceKey({}),
    (error) =>
      error instanceof Error &&
      error.message.includes("AMAP_WEB_SERVICE_KEY") &&
      !error.message.includes(secret),
  );
});
