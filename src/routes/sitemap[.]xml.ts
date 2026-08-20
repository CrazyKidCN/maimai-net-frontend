import { createFileRoute } from "@tanstack/react-router";
import { CATEGORIES, DB_META } from "@/data/songs";
import { SITEMAP_ROUTES, SITE_ORIGIN } from "@/lib/seo";

const lastmod = DB_META.updated.replace(/\./g, "-");

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function urlEntry(path: string, priority: string, changefreq: string) {
  return `  <url>
    <loc>${escapeXml(`${SITE_ORIGIN}${path}`)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

function buildSitemap() {
  const entries = SITEMAP_ROUTES.map((route) =>
    urlEntry(
      route.path,
      route.priority,
      route.path === "/database" || route.path === "/songs"
        ? "weekly"
        : "monthly",
    ),
  );
  // The category views are real landing pages: linked from /database and each
  // one renders its own title, description and song list.
  for (const cat of CATEGORIES) {
    entries.push(
      urlEntry(`/songs?cat=${encodeURIComponent(cat)}`, "0.6", "weekly"),
    );
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(buildSitemap(), {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=86400",
          },
        }),
    },
  },
});
