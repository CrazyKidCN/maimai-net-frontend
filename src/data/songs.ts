import maidata from "@/data/maidata.json";

export type Song = {
  title: string;
  artist: string;
  category: string;
  image_file: string;
  version: string;
  dx_lev_bas?: string;
  dx_lev_adv?: string;
  dx_lev_exp?: string;
  dx_lev_mas?: string;
  dx_lev_remas?: string;
  lev_bas?: string;
  lev_adv?: string;
  lev_exp?: string;
  lev_mas?: string;
  lev_remas?: string;
};

export const COVER_BASE = "/covers/";

export const songs: Song[] = Array.isArray(maidata)
  ? (maidata as Song[])
  : [];

export const localCoverPath = (file: string) => `/covers/${file}`;

export const COVER_URL = (file: string) => `/covers/${file}`;

export const CATEGORIES = [
  "舞萌",
  "niconico＆VOCALOID™",
  "其他游戏",
  "东方Project",
  "音击/中二节奏",
  "流行&动漫",
] as const;

export const DB_META = {
  version: "Ver.CN1.60",
  updated: "2026.12.17",
  updatedZh: "2026年12月17日",
  source: "国服舞萌DX 微信公众号 maimaiNET",
  repo: "https://github.com/CrazyKidCN/maimaiDX-CN-songs-database",
  domain: "maimai-net.cn",
} as const;

export function hasDx(song: Song) {
  return Boolean(song.dx_lev_bas);
}

export function hasStd(song: Song) {
  return Boolean(song.lev_bas);
}

export function songKey(song: Song) {
  return `${song.title}::${song.image_file}`;
}

export type DiffKey = "bas" | "adv" | "exp" | "mas" | "remas";

export const DIFFS: { key: DiffKey; label: string }[] = [
  { key: "bas", label: "BAS" },
  { key: "adv", label: "ADV" },
  { key: "exp", label: "EXP" },
  { key: "mas", label: "MAS" },
  { key: "remas", label: "Re:MAS" },
];

export function dxLevel(song: Song, key: DiffKey) {
  return song[`dx_lev_${key}` as keyof Song] as string | undefined;
}

export function stdLevel(song: Song, key: DiffKey) {
  return song[`lev_${key}` as keyof Song] as string | undefined;
}

export function computeStats(list: Song[] = songs) {
  let dx = 0;
  let std = 0;
  const cats: Record<string, number> = {};
  const vers: Record<string, number> = {};
  for (const s of list) {
    if (hasDx(s)) dx += 1;
    if (hasStd(s)) std += 1;
    cats[s.category] = (cats[s.category] ?? 0) + 1;
    vers[s.version] = (vers[s.version] ?? 0) + 1;
  }
  return {
    total: list.length,
    dx,
    std,
    categories: cats,
    versions: vers,
    latestCount: vers["舞萌DX 2027"] ?? 0,
  };
}

export const STATS = computeStats();

export function latestSongs(count = 8) {
  return songs.slice(-count).reverse();
}

export function pickRandom(pool: Song[] = songs) {
  const list = Array.isArray(pool) ? pool : [];
  if (list.length === 0) return null;
  return list[Math.floor(Math.random() * list.length)] ?? null;
}

export function matchesQuery(song: Song, q: string) {
  if (!q) return true;
  const n = q.trim().toLowerCase();
  if (!n) return true;
  return (
    song.title.toLowerCase().includes(n) ||
    song.artist.toLowerCase().includes(n) ||
    song.version.toLowerCase().includes(n) ||
    song.category.toLowerCase().includes(n)
  );
}

export const VERSION_GROUPS = [
  "舞萌DX 2027",
  "舞萌DX 2026",
  "舞萌DX 2025",
  "舞萌DX 2024",
  "舞萌DX 2023",
  "舞萌DX 2022",
  "舞萌DX 2021",
  "舞萌DX",
  "FiNALE",
] as const;

export const ALL_VERSIONS = [
  "舞萌DX 2027",
  "舞萌DX 2026",
  "舞萌DX 2025",
  "舞萌DX 2024",
  "舞萌DX 2023",
  "舞萌DX 2022",
  "舞萌DX 2021",
  "舞萌DX",
  "FiNALE",
  "MiLK PLUS",
  "MiLK",
  "MURASAKi PLUS",
  "MURASAKi",
  "PiNK PLUS",
  "PiNK",
  "ORANGE PLUS",
  "ORANGE",
  "GreeN PLUS",
  "GreeN",
  "maimai PLUS",
  "maimai",
] as const;

export const ALL_LEVELS = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "7+",
  "8",
  "8+",
  "9",
  "9+",
  "10",
  "10+",
  "11",
  "11+",
  "12",
  "12+",
  "13",
  "13+",
  "14",
  "14+",
  "15",
] as const;

export type ChartFilter = "all" | "dx" | "std";

export type SongFilters = {
  query: string;
  categories: string[];
  versions: string[];
  chart: ChartFilter;
  diffs: DiffKey[];
  levels: string[];
};

export const EMPTY_FILTERS: SongFilters = {
  query: "",
  categories: [],
  versions: [],
  chart: "all",
  diffs: [],
  levels: [],
};

export function songMatchesFilters(song: Song, f: SongFilters) {
  if (!matchesQuery(song, f.query)) return false;
  if (f.categories.length > 0 && !f.categories.includes(song.category)) return false;
  if (f.versions.length > 0 && !f.versions.includes(song.version)) return false;
  if (f.chart === "dx" && !hasDx(song)) return false;
  if (f.chart === "std" && !hasStd(song)) return false;

  const needSlot = f.diffs.length > 0 || f.levels.length > 0;
  if (!needSlot) return true;

  const keys = f.diffs.length > 0 ? f.diffs : DIFFS.map((d) => d.key);
  for (const key of keys) {
    if (f.chart !== "std") {
      const lv = dxLevel(song, key);
      if (lv && (f.levels.length === 0 || f.levels.includes(lv))) return true;
    }
    if (f.chart !== "dx") {
      const lv = stdLevel(song, key);
      if (lv && (f.levels.length === 0 || f.levels.includes(lv))) return true;
    }
  }
  return false;
}

export function filterSongs(list: Song[], f: SongFilters) {
  return list.filter((s) => songMatchesFilters(s, f));
}


const PALETTE = [
  ["#ff4d6d", "#ff8a3d"],
  ["#ff8a3d", "#ffd23c"],
  ["#2ad4e8", "#4d8bff"],
  ["#ff4d8d", "#e85cff"],
  ["#2ee6a6", "#1ec8e0"],
  ["#7be04a", "#2ee6a6"],
  ["#4d8bff", "#e85cff"],
  ["#e85cff", "#ff4d6d"],
] as const;

export function jacketColors(title: string) {
  let h = 0;
  for (let i = 0; i < title.length; i += 1) h = (h * 33 + title.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
