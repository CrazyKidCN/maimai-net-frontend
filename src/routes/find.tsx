import { createFileRoute } from "@tanstack/react-router";
import { LocationFinder } from "@/components/find/location-finder";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const Route = createFileRoute("/find")({
  head: () => ({
    meta: [
      { title: "查找附近的舞萌DX - maimai-net.cn" },
      {
        name: "description",
        content:
          "选择省市区筛选可以游玩舞萌DX的机厅，定位当前位置后快速查找距离最近的机台。",
      },
    ],
  }),
  component: FindPage,
});

function FindPage() {
  return (
    <div className="min-h-dvh text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
          FIND A MAIMAIDX
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
          查找附近的舞萌DX
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          点击“定位当前位置”，一键查找距离您最近的机台
        </p>
        <div className="mt-8">
          <LocationFinder />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
