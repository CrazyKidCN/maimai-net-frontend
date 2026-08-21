import { createFileRoute } from "@tanstack/react-router";
import { handleLocationRegeo } from "@/lib/locations/regeo.server";

export const Route = createFileRoute("/api/location-regeo")({
  server: {
    handlers: {
      GET: ({ request }) => handleLocationRegeo(request),
    },
  },
});
