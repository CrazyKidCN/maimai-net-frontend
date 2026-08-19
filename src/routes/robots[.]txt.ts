import { createFileRoute } from "@tanstack/react-router";
import { SITE_ORIGIN } from "@/lib/seo";

// `/login` is left crawlable on purpose: it carries `noindex`, and a
// robots-blocked URL can never be read to discover that tag.
const body = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /auth/

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(body, {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=86400",
          },
        }),
    },
  },
});
