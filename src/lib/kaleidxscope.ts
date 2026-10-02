import {
  COVER_URL,
  dxLevel,
  hasDx,
  hasStd,
  stdLevel,
  type DiffKey,
  type Song,
} from "@/data/songs";

export const DIFF_FULL: { key: DiffKey; label: string }[] = [
  { key: "bas", label: "BASIC" },
  { key: "adv", label: "ADVANCED" },
  { key: "exp", label: "EXPERT" },
  { key: "mas", label: "MASTER" },
  { key: "remas", label: "Re:MASTER" },
];

/** JP `from` field → 国服 version. PLUS shares the year of its base version. */
export function cnVersionFromJp(from: string): string {
  const text = from ?? "";
  if (/CiRCLE/i.test(text)) return "舞萌DX 2026";
  if (/PRiSM/i.test(text)) return "舞萌DX 2025";
  if (/BUDDiES/i.test(text)) return "舞萌DX 2024";
  if (/FESTiVAL/i.test(text)) return "舞萌DX 2023";
  if (/UNiVERSE/i.test(text)) return "舞萌DX 2022";
  if (/Splash/i.test(text)) return "舞萌DX 2021";
  if (/でらっくす/.test(text)) return "舞萌DX";
  if (/FiNALE/i.test(text)) return "FiNALE";
  if (/MiLK PLUS/i.test(text)) return "MiLK PLUS";
  if (/MiLK/i.test(text)) return "MiLK";
  if (/MURASAKi PLUS/i.test(text)) return "MURASAKi PLUS";
  if (/MURASAKi/i.test(text)) return "MURASAKi";
  if (/PiNK PLUS/i.test(text)) return "PiNK PLUS";
  if (/PiNK/i.test(text)) return "PiNK";
  if (/ORANGE PLUS/i.test(text)) return "ORANGE PLUS";
  if (/ORANGE/i.test(text)) return "ORANGE";
  if (/GreeN PLUS/i.test(text)) return "GreeN PLUS";
  if (/GreeN/i.test(text)) return "GreeN";
  if (/maimai PLUS/i.test(text)) return "maimai PLUS";
  if (/maimai/i.test(text)) return "maimai";
  return text;
}

export type GuideLevels = Partial<Record<DiffKey, string>>;

export type GuideSong = {
  id: number;
  title: string;
  artist: string;
  category: string;
  version: string;
  imageFile?: string;
  chart: "dx" | "std";
  levels: GuideLevels;
};

/** Same-origin jacket URL: song-DB covers, or vendored kaleidx extras. */
export function guideJacketSrc(song: Pick<GuideSong, "imageFile">): string {
  const file = song.imageFile?.trim() ?? "";
  if (!file) return "";
  if (
    file.startsWith("/covers/") ||
    file.startsWith("/kaleidxscope/jackets/")
  ) {
    return file;
  }
  if (file.startsWith("/") || file.includes("://")) return "";
  return COVER_URL(file);
}

export function levelsFromSong(
  song: Song,
  preferDx = true,
): {
  chart: "dx" | "std";
  levels: GuideLevels;
} {
  const useDx = preferDx ? hasDx(song) : hasStd(song);
  const chart: "dx" | "std" = useDx ? "dx" : "std";
  const levels: GuideLevels = {};
  for (const { key } of DIFF_FULL) {
    const lv = chart === "dx" ? dxLevel(song, key) : stdLevel(song, key);
    if (lv) levels[key] = lv;
  }
  return { chart, levels };
}

export function masLabel(levels: GuideLevels) {
  return levels.mas ? `MAS ${levels.mas}` : null;
}
