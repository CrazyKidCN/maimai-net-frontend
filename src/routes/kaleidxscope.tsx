import { createFileRoute } from "@tanstack/react-router";
import { KaleidxscopePage } from "@/components/kaleidxscope-page";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SITE_KEYWORDS, breadcrumbs, seo } from "@/lib/seo";

export const Route = createFileRoute("/kaleidxscope")({
  head: () => {
    const base = seo({
      title: "万花筒攻略 - 舞萌DX国服 KALEIDXSCOPE | maimai-net.cn",
      description:
        "舞萌DX 国服万花筒（KALEIDXSCOPE）Stage 1 攻略：青／白／紫／黒／黄／赤六扇门的发现条件、钥匙条件、LIFE 日程与门曲一览。",
      path: "/kaleidxscope",
      keywords: [
        "万花筒",
        "万花筒攻略",
        "KALEIDXSCOPE",
        "青の扉",
        "黒の扉",
        "舞萌DX万花筒",
        ...SITE_KEYWORDS,
      ],
      jsonLd: [
        breadcrumbs([
          { name: "首页", path: "/" },
          { name: "万花筒攻略", path: "/kaleidxscope" },
        ]),
      ],
    });
    return {
      ...base,
      links: [
        ...base.links,
        { rel: "preconnect", href: "https://assets2.lxns.net" },
      ],
    };
  },
  component: KaleidxRoute,
});

function KaleidxRoute() {
  return (
    <div className="min-h-dvh text-ink">
      <SiteHeader />
      <KaleidxscopePage />
      <SiteFooter />
    </div>
  );
}
