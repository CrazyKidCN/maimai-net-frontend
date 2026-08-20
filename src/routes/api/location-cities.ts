import { createFileRoute } from "@tanstack/react-router";
import { locationProvinceQuerySchema } from "@/lib/locations/model";
import { getLocationCitiesResponse } from "@/lib/locations/service.server";

export const Route = createFileRoute("/api/location-cities")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const query = locationProvinceQuerySchema.safeParse({
          province: url.searchParams.get("province"),
        });
        if (!query.success) {
          return Response.json(
            { error: "province is required" },
            { status: 400, headers: { "cache-control": "no-store" } },
          );
        }

        return Response.json(await getLocationCitiesResponse(query.data.province), {
          headers: {
            "cache-control":
              "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});
