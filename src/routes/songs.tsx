import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SongBrowser } from "@/components/song-browser";
import { CATEGORIES, DB_META, STATS } from "@/data/songs";
import { SITE_KEYWORDS, SITE_ORIGIN, breadcrumbs, seo } from "@/lib/seo";

type SongsSearch = {
  cat?: string;
  q?: string;
};

export const Route = createFileRoute("/songs")({
  validateSearch: (s: Record<string, unknown>): SongsSearch => ({
    cat: typeof s.cat === "string" ? s.cat : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: ({ match }) => {
    const { cat: rawCat, q } = match.search;
    const cat = CATEGORIES.find((c) => c === rawCat);
    // `?q=` is an unbounded URL space and an unknown `?cat=` renders an empty
    // grid — neither belongs in an index.
    const noindex = Boolean(q?.trim()) || (Boolean(rawCat) && !cat);
    const trail = [
      { name: "首页", path: "/" },
      { name: "国服曲库", path: "/songs" },
    ];

    if (cat) {
      const count = STATS.categories[cat] ?? 0;
      return seo({
        title: `${cat} 曲目一览 - 舞萌DX国服曲库 | maimai-net.cn`,
        description: `舞萌DX 国服「${cat}」分类共收录 ${count} 首曲目，可查标准 / DX 谱面的 BAS、ADV、EXP、MAS、Re:MAS 等级与登场版本。`,
        path: `/songs?cat=${encodeURIComponent(cat)}`,
        keywords: [`${cat}`, `舞萌DX ${cat}`, ...SITE_KEYWORDS],
        noindex,
        jsonLd: [
          breadcrumbs([...trail, { name: cat, path: `/songs?cat=${encodeURIComponent(cat)}` }]),
          {
            "@type": "CollectionPage",
            name: `${cat} 曲目一览`,
            url: `${SITE_ORIGIN}/songs?cat=${encodeURIComponent(cat)}`,
            inLanguage: "zh-CN",
            about: cat,
          },
        ],
      });
    }

    return seo({
      title: `国服曲库 - 舞萌DX 全部 ${STATS.total} 首曲目一览 | maimai-net.cn`,
      description: `舞萌DX 国服完整曲库：${STATS.total} 首曲目按分类、登场版本与谱面类型筛选，可查标准 / DX 谱面各难度等级。数据版本 ${DB_META.version}。`,
      path: "/songs",
      noindex,
      jsonLd: [
        breadcrumbs(trail),
        {
          "@type": "CollectionPage",
          name: "舞萌DX 国服曲库",
          url: `${SITE_ORIGIN}/songs`,
          inLanguage: "zh-CN",
        },
      ],
    });
  },
  component: SongsPage,
});

function SongsPage() {
  const { cat, q } = Route.useSearch();
  return (
    <div className="min-h-dvh text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
          LIBRARY
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
          国服曲库
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          共 {STATS.total} 首 · {DB_META.version} · 数据来自 {DB_META.source}
        </p>
        <div className="mt-8">
          <SongBrowser initialQuery={q ?? ""} initialCat={cat ?? "全部"} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
