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
          "在地图上查看当前城市的舞萌DX官方门店地址，并按直线距离查找附近门店。",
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
          选择省市区即可浏览官方门店；只有点击“定位到我”后才会请求精确位置，坐标只保留在当前页面。
        </p>
        <div className="mt-8">
          <LocationFinder />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
