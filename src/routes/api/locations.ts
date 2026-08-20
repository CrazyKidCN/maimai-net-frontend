import { createFileRoute } from "@tanstack/react-router";
import { locationRegionQuerySchema } from "@/lib/locations/model";
import { getLocationResponse } from "@/lib/locations/service.server";

export const Route = createFileRoute("/api/locations")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const filter = locationRegionQuerySchema.safeParse({
          province: url.searchParams.get("province"),
          city: url.searchParams.get("city"),
          district: url.searchParams.get("district") ?? "",
        });
        if (!filter.success) {
          return Response.json(
            { error: "province and city are required" },
            { status: 400, headers: { "cache-control": "no-store" } },
          );
        }

        return Response.json(await getLocationResponse(filter.data), {
          headers: {
            "cache-control":
              "public, max-age=60, s-maxage=600, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});
