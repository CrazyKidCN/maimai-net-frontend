import { createFileRoute } from "@tanstack/react-router";
import { getLocationResponse } from "@/lib/locations/service.server";

export const Route = createFileRoute("/api/locations")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(await getLocationResponse(), {
          headers: {
            "cache-control":
              "public, max-age=60, s-maxage=600, stale-while-revalidate=86400",
          },
        }),
    },
  },
});
