import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SongBrowser } from "@/components/song-browser";
import { DB_META, STATS } from "@/data/songs";

type SongsSearch = {
  cat?: string;
  q?: string;
};

export const Route = createFileRoute("/songs")({
  validateSearch: (s: Record<string, unknown>): SongsSearch => ({
    cat: typeof s.cat === "string" ? s.cat : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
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
