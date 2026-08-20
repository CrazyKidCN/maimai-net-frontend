import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("uses project-owned PWA metadata and bundled icons", () => {
  const manifest = JSON.parse(
    readFileSync(join(ROOT, "public/manifest.webmanifest"), "utf8"),
  );
  assert.equal(manifest.name, "maimai-net.cn - 舞萌DX国服非官方粉丝站");
  assert.equal(manifest.short_name, "maimai-net.cn");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(
    manifest.icons.map((icon) => icon.src),
    ["/icons/icon-192.png", "/icons/icon-512.png"],
  );

  readFileSync(join(ROOT, "public/icons/apple-touch-icon.png"));
  readFileSync(join(ROOT, "public/icons/icon-192.png"));
  readFileSync(join(ROOT, "public/icons/icon-512.png"));
});

test("does not wire the Grok-specific PWA runtime", () => {
  const rootRoute = readFileSync(join(ROOT, "src/routes/__root.tsx"), "utf8");
  const viteConfig = readFileSync(join(ROOT, "vite.config.ts"), "utf8");

  assert.match(rootRoute, /href: "\/manifest\.webmanifest"/);
  assert.doesNotMatch(rootRoute, /__grok|grok-app-builder\/extensions\.js/);
  assert.doesNotMatch(viteConfig, /grokPwaPlugin|__grok/);
});
