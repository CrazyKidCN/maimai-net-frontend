import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StreamIn } from "@/components/stream-in";
import { STATS } from "@/data/songs";
import { WEBSITE_NODE, seo } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    seo({
      title: "maimai-net.cn - 舞萌DX国服曲库与随机抽歌",
      description: `非官方舞萌DX（maimai）国服粉丝站。收录 ${STATS.total} 首国服曲目的标准 / DX 谱面等级、封面索引，并提供随机抽歌工具。`,
      path: "/",
      jsonLd: [WEBSITE_NODE],
    }),
  component: Home,
});

function Home() {
  return (
    <div className="flex min-h-dvh flex-col text-ink">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-6 py-20">
        <StreamIn className="w-full max-w-lg">
          <div className="rounded-2xl bg-white/70 px-8 py-16 text-center shadow-card backdrop-blur-md">
            <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
              HOME
            </p>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
              主页建设中...
            </h1>
          </div>
        </StreamIn>
      </main>
      <SiteFooter />
    </div>
  );
}