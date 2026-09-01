import { DB_META, STATS } from "@/data/songs";

/**
 * Canonical origin for absolute URLs. Crawlers and X's card scraper reject
 * relative og:image / canonical values, so this must never fall back to a
 * relative path — the domain is the source of truth when the deploy forgets
 * `VITE_PUBLIC_HOSTNAME`.
 */
const host = import.meta.env.VITE_PUBLIC_HOSTNAME || DB_META.domain;

export const SITE_ORIGIN = `https://${host}`;
export const SITE_NAME = "maimai-net.cn";
export const OG_IMAGE = `${SITE_ORIGIN}/og.jpg`;
export const OG_IMAGE_ALT = "maimai-net.cn 舞萌DX国服曲库";

export const SITE_KEYWORDS = [
  "舞萌DX",
  "maimai",
  "maimaiDX",
  "舞萌DX国服",
  "国服曲库",
  "舞萌DX曲库",
  "谱面等级",
  "定数查询",
  "随机抽歌",
  "万花筒",
  "KALEIDXSCOPE",
];

const ROBOTS_INDEX =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
const ROBOTS_NOINDEX = "noindex, nofollow";

type MetaTag = Record<string, unknown>;

export type SeoInput = {
  /** Page title, already including the brand suffix. */
  title: string;
  description: string;
  /** Canonical path, e.g. `/songs`. Query strings are allowed. */
  path: string;
  keywords?: string[];
  noindex?: boolean;
  /** schema.org nodes, emitted as one `@graph` script. */
  jsonLd?: object[];
};

export function seo({
  title,
  description,
  path,
  keywords = SITE_KEYWORDS,
  noindex = false,
  jsonLd,
}: SeoInput) {
  const url = `${SITE_ORIGIN}${path}`;
  const meta: MetaTag[] = [
    { title },
    { name: "description", content: description },
    { name: "keywords", content: keywords.join(",") },
    { name: "robots", content: noindex ? ROBOTS_NOINDEX : ROBOTS_INDEX },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: OG_IMAGE },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: OG_IMAGE_ALT },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: OG_IMAGE },
    { name: "twitter:image:alt", content: OG_IMAGE_ALT },
  ];
  if (jsonLd && jsonLd.length > 0) {
    meta.push({
      "script:ld+json": { "@context": "https://schema.org", "@graph": jsonLd },
    });
  }
  // Search engines follow `noindex` but still merge signals from a canonical,
  // so only indexable pages declare one.
  const links = noindex ? [] : [{ rel: "canonical", href: url }];
  return { meta, links };
}

export function breadcrumbs(trail: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_ORIGIN}${item.path}`,
    })),
  };
}

export const WEBSITE_NODE = {
  "@type": "WebSite",
  "@id": `${SITE_ORIGIN}/#website`,
  url: `${SITE_ORIGIN}/`,
  name: SITE_NAME,
  alternateName: "舞萌DX国服曲库",
  inLanguage: "zh-CN",
  description: `非官方舞萌DX 国服资讯站，收录 ${STATS.total} 首曲目的标准 / DX 谱面等级与封面索引。`,
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE_ORIGIN}/songs?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

/** Pages worth crawling, newest-content-first. Feeds sitemap.xml. */
export const SITEMAP_ROUTES: { path: string; priority: string }[] = [
  { path: "/database", priority: "1.0" },
  { path: "/songs", priority: "0.9" },
  { path: "/kaleidxscope", priority: "0.85" },
  { path: "/", priority: "0.8" },
  { path: "/random", priority: "0.7" },
];
