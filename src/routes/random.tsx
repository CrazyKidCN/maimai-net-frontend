import { createFileRoute } from "@tanstack/react-router";
import { RandomDraw } from "@/components/random-draw";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const Route = createFileRoute("/random")({ component: RandomPage });

function RandomPage() {
  return (
    <div className="min-h-dvh text-ink">
      <SiteHeader />
      <RandomDraw />
      <SiteFooter />
    </div>
  );
}
