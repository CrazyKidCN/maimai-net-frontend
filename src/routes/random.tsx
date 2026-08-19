import { createFileRoute } from "@tanstack/react-router";
import { RandomDraw } from "@/components/random-draw";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { STATS } from "@/data/songs";
import { SITE_KEYWORDS, breadcrumbs, seo } from "@/lib/seo";

export const Route = createFileRoute("/random")({
  head: () =>
    seo({
      title: "舞萌DX随机抽歌 - 按等级分类筛选抽选池 | maimai-net.cn",
      description: `从 ${STATS.total} 首舞萌DX 国服曲目里随机抽歌：可按等级、难度、分类与登场版本筛选，自建抽选池，配置支持导入导出。`,
      path: "/random",
      keywords: ["随机抽歌", "舞萌DX抽歌", "maimai 抽歌", ...SITE_KEYWORDS],
      jsonLd: [
        breadcrumbs([
          { name: "首页", path: "/" },
          { name: "随机抽歌", path: "/random" },
        ]),
      ],
    }),
  component: RandomPage,
});

function RandomPage() {
  return (
    <div className="min-h-dvh text-ink">
      <SiteHeader />
      <RandomDraw />
      <SiteFooter />
    </div>
  );
}
