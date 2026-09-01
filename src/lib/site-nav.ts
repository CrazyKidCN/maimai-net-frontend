export const SITE_PAGES = [
  { to: "/", label: "主页" },
  { to: "/find", label: "附近mai" },
  { to: "/database", label: "歌曲数据库" },
  { to: "/kaleidxscope", label: "万花筒攻略" },
] as const;

export const SITE_TOOLS = [{ to: "/random", label: "随机抽歌" }] as const;

export type SitePageTo = (typeof SITE_PAGES)[number]["to"];
