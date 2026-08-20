import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Database,
  Dices,
  Github,
  Radio,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { PlayRing } from "@/components/play-ring";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SongCard } from "@/components/song-card";
import { SongDialog } from "@/components/song-dialog";
import { StreamIn } from "@/components/stream-in";
import { Button } from "@/components/ui/button";
import {
  CATEGORIES,
  DB_META,
  STATS,
  latestSongs,
  type Song,
} from "@/data/songs";
import { SITE_ORIGIN, breadcrumbs, seo } from "@/lib/seo";

export const Route = createFileRoute("/database")({
  head: () =>
    seo({
      title: "舞萌DX国服歌曲数据库 - maimai-net.cn",
      description: `舞萌DX 国服曲库数据：${STATS.total} 首曲目、${STATS.dx} 张 DX 谱面与 ${STATS.std} 张标准谱面的 BAS/ADV/EXP/MAS/Re:MAS 等级，含分类、登场版本与封面索引。数据版本 ${DB_META.version}。`,
      path: "/database",
      jsonLd: [
        breadcrumbs([
          { name: "首页", path: "/" },
          { name: "歌曲数据库", path: "/database" },
        ]),
        {
          "@type": "Dataset",
          name: "舞萌DX 国服歌曲数据库",
          description: `国服舞萌DX ${STATS.total} 首曲目的标题、艺术家、分类、登场版本与标准 / DX 谱面等级。`,
          url: `${SITE_ORIGIN}/database`,
          inLanguage: "zh-CN",
          isAccessibleForFree: true,
          keywords: ["舞萌DX", "maimai", "国服曲库", "谱面等级"],
          creator: { "@type": "Organization", name: "maimai-net.cn" },
          distribution: {
            "@type": "DataDownload",
            encodingFormat: "application/json",
            contentUrl: DB_META.repo,
          },
          version: DB_META.version,
          dateModified: DB_META.updated.replace(/\./g, "-"),
        },
      ],
    }),
  component: DatabasePage,
});

function DatabasePage() {
  const featured = latestSongs(8);
  const [active, setActive] = useState<Song | null>(null);

  return (
    <div className="min-h-dvh text-ink">
      <SiteHeader />
      <Hero />
      <StatsStrip />
      <CategoryStrip />

      <StreamIn>
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
                LATEST
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
                最近更新
              </h2>
              <p className="mt-2 max-w-xl text-sm text-muted">
                按曲库数据倒序展示最近收录的 8 首。
              </p>
            </div>
            <Button
              asChild
              variant="outline"
              className="bg-white/40 backdrop-blur-md"
            >
              <Link to="/songs">
                打开完整曲库
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {featured.map((song) => (
              <SongCard
                key={`${song.title}-${song.image_file}`}
                song={song}
                onOpen={setActive}
              />
            ))}
          </div>
        </section>
      </StreamIn>

      <AboutSection />
      <DataSection />
      <CtaBand />
      <SiteFooter />
      <SongDialog song={active} onClose={() => setActive(null)} />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-16">
        <div className="stagger-in">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-muted shadow-card backdrop-blur-md">
            <span className="size-1.5 rounded-full bg-pink" />
            {DB_META.version} · {DB_META.updatedZh}
          </p>
          <h1 className="mt-5 font-display text-[2.15rem] font-extrabold leading-[1.12] tracking-tight text-ink sm:text-5xl lg:text-[3.1rem]">
            舞萌DX国服歌曲数据库
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            开源项目 maimaiDX-CN-songs-database 的曲目档案。给 QQ 群
            BOT、查等级、做工具的人，一份干净的国服歌曲数据。
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Button asChild size="lg">
              <Link to="/random">
                <Dices className="size-4" />
                随机抽歌
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link to="/songs">浏览曲库</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="bg-white/40 backdrop-blur-md"
            >
              <a href={DB_META.repo} target="_blank" rel="noreferrer">
                <Github className="size-4" />
                GitHub
              </a>
            </Button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[440px]">
          <div className="hero-float relative">
            <img
              src="/hero-archive.svg"
              alt=""
              className="aspect-4/3 w-full rounded-2xl object-cover shadow-card"
            />
            <div className="absolute -bottom-8 -left-2 sm:-left-8">
              <PlayRing size={188} className="drop-shadow-xl" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatsStrip() {
  const items = [
    { label: "收录曲目", value: STATS.total.toLocaleString("zh-CN") },
    { label: "DX 谱面", value: STATS.dx.toLocaleString("zh-CN") },
    { label: "标准谱面", value: STATS.std.toLocaleString("zh-CN") },
    { label: "2026 新曲", value: String(STATS.latestCount) },
  ];
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl bg-white/70 shadow-card backdrop-blur-md sm:grid-cols-4">
        {items.map((item, i) => (
          <StreamIn
            key={item.label}
            index={i}
            className={
              i > 0 ? "border-t border-line sm:border-l sm:border-t-0" : ""
            }
          >
            <div className="px-5 py-6">
              <p className="font-display text-3xl font-extrabold tabular-nums text-ink">
                {item.value}
              </p>
              <p className="mt-1 text-xs font-medium tracking-wide text-muted">
                {item.label}
              </p>
            </div>
          </StreamIn>
        ))}
      </div>
    </section>
  );
}

function CategoryStrip() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
      <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
        CATEGORIES
      </p>
      <h2 className="mt-2 font-display text-2xl font-extrabold">六大分类</h2>
      <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {CATEGORIES.map((cat, i) => (
          <StreamIn key={cat} index={i}>
            <Link
              to="/songs"
              search={{ cat }}
              className="block h-full rounded-xl bg-white/70 px-3 py-4 text-center shadow-card backdrop-blur-md transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <p className="font-display text-sm font-bold leading-snug">
                {cat}
              </p>
              <p className="mt-1 text-xs tabular-nums text-muted">
                {STATS.categories[cat] ?? 0} 首
              </p>
            </Link>
          </StreamIn>
        ))}
      </div>
    </section>
  );
}

function AboutSection() {
  const cards = [
    {
      icon: Database,
      title: "一份 JSON，全部曲目",
      body: "maidata.json 覆盖标题、艺术家、分类、版本、标准 / DX 等级与封面文件名。字段一眼能懂。",
    },
    {
      icon: Radio,
      title: "数据来自国服官方渠道",
      body: "抓取自舞萌DX 微信公众号 maimaiNET，专门服务国服 BOT 与查询。",
    },
    {
      icon: Sparkles,
      title: "为抽歌而生",
      body: "仓库最初就是给 QQ 群 BOT 随机 roll 歌用的。这里也把这个动作做成一键可玩。",
    },
  ];
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
        ABOUT
      </p>
      <h2 className="mt-2 max-w-xl font-display text-2xl font-extrabold sm:text-3xl">
        给国服工具作者的曲目底盘
      </h2>
      <div className="mt-8 grid gap-3 md:grid-cols-3">
        {cards.map((card, i) => (
          <StreamIn key={card.title} index={i} className="h-full">
            <article className="h-full rounded-xl bg-white/70 p-5 shadow-card backdrop-blur-md">
              <card.icon className="size-5 text-pink" />
              <h3 className="mt-4 font-display text-lg font-bold">
                {card.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {card.body}
              </p>
            </article>
          </StreamIn>
        ))}
      </div>
    </section>
  );
}

function DataSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
      <div className="grid items-stretch gap-6 overflow-hidden rounded-2xl bg-deep/78 p-6 text-deep-fg shadow-card backdrop-blur-md sm:p-10 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="font-display text-xs font-bold tracking-[0.18em] text-cyan">
            SCHEMA
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold">
            字段说明
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-deep-muted">
            封面文件名对应仓库 cover 目录。其它字段按名称即可理解。
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            <li>
              <code className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-cyan">
                image_file
              </code>
              <span className="mt-1 block text-deep-muted">
                对应 GitHub 仓库 cover/ 下的封面文件。
              </span>
            </li>
            <li>
              <code className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-cyan">
                dx_lev_* / lev_*
              </code>
              <span className="mt-1 block text-deep-muted">
                DX 与标准谱的 BAS / ADV / EXP / MAS / Re:MAS 等级。
              </span>
            </li>
            <li>
              <code className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-cyan">
                version · category
              </code>
              <span className="mt-1 block text-deep-muted">
                登场版本与六大分类，方便按版本和曲风过滤。
              </span>
            </li>
          </ul>
        </div>
        <pre className="overflow-x-auto rounded-xl bg-black/35 p-4 font-mono text-[12px] leading-relaxed sm:p-5">
          <JsonSample />
        </pre>
      </div>
    </section>
  );
}

function CtaBand() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-pink/85 px-6 py-8 text-white shadow-card backdrop-blur-md sm:flex-row sm:items-center sm:px-10">
        <div>
          <h2 className="font-display text-2xl font-extrabold">
            克隆仓库，接上你的 BOT
          </h2>
          <p className="mt-2 max-w-xl text-sm text-white/85">
            数据持续跟随国服版本更新。欢迎 Star、提 Issue，或直接抽一首热热手。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="deep">
            <Link to="/random">
              <Dices className="size-4" />
              抽一首
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <a href={DB_META.repo} target="_blank" rel="noreferrer">
              <Github className="size-4" />
              打开仓库
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}

function JsonSample() {
  const rows: [string, string][] = [
    ["title", "HOT LIMIT"],
    ["artist", "T.M.Revolution [covered by 光吉猛修]"],
    ["category", "流行&动漫"],
    ["image_file", "2f53230db95fda85.png"],
    ["dx_lev_bas", "4"],
    ["dx_lev_adv", "6"],
    ["dx_lev_exp", "9"],
    ["dx_lev_mas", "11+"],
    ["version", "舞萌DX"],
  ];
  return (
    <code className="block text-deep-muted">
      <span className="text-deep-fg/70">{"{"}</span>
      {rows.map(([key, value], i) => (
        <span key={key} className="block pl-4">
          <span className="text-cyan">"{key}"</span>
          <span className="text-deep-fg/55">: </span>
          <span className="text-peach">"{value}"</span>
          {i < rows.length - 1 ? (
            <span className="text-deep-fg/45">,</span>
          ) : null}
        </span>
      ))}
      <span className="text-deep-fg/70">{"}"}</span>
    </code>
  );
}
