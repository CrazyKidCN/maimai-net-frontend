import { createFileRoute } from "@tanstack/react-router";
import { locationCityQuerySchema } from "@/lib/locations/model";
import { getLocationDistrictsResponse } from "@/lib/locations/service.server";

export const Route = createFileRoute("/api/location-districts")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const query = locationCityQuerySchema.safeParse({
          province: url.searchParams.get("province"),
          city: url.searchParams.get("city"),
        });
        if (!query.success) {
          return Response.json(
            { error: "province and city are required" },
            { status: 400, headers: { "cache-control": "no-store" } },
          );
        }

        return Response.json(await getLocationDistrictsResponse(query.data), {
          headers: {
            "cache-control":
              "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});
