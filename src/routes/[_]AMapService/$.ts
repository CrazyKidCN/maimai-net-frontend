import { createFileRoute } from "@tanstack/react-router";
import { handleAmapServiceProxy } from "@/lib/locations/amap-proxy.server";

export const Route = createFileRoute("/_AMapService/$")({
  server: {
    handlers: {
      GET: ({ request }) => handleAmapServiceProxy(request),
    },
  },
});
