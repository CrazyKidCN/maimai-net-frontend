import { createFileRoute } from "@tanstack/react-router";
import { getLocationProvincesResponse } from "@/lib/locations/service.server";

export const Route = createFileRoute("/api/location-provinces")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(await getLocationProvincesResponse(), {
          headers: {
            "cache-control":
              "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        }),
    },
  },
});
