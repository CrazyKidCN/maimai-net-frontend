import { songs, type Song } from "@/data/songs";
import {
  cnVersionFromJp,
  levelsFromSong,
  type GuideSong,
} from "@/lib/kaleidxscope";

export type DoorId =
  | "blue"
  | "white"
  | "purple"
  | "black"
  | "yellow"
  | "red"
  | "prism";

export type DoorDef = {
  id: DoorId;
  pill: string;
  title: string;
  area: string;
  accent: string;
  wash: string;
  gate: string;
  emblem: string;
  discover: string;
  key: string;
  openShort: string;
  keyShort: string;
  track1: string;
  track2: string;
  reward: string;
  doorSongId: number;
  doorSongTitle: string;
  keySongs: { id: number; title: string }[];
  /** Nav pill / featured timing, e.g. 10月4号后(预计) */
  timing?: string;
  /** Caption under key jackets (e.g. Master Key fragments, not replay list). */
  keyNote?: string;
  keyIcon?: string;
};

const REWARD = "解禁该曲至通常模式，并获得该门碎片";

export const LIFE_STEPS = [
  { day: 1, life: 1, cap: "MASTER 或以上", tag: "mas" },
  { day: 4, life: 10, cap: "MASTER 或以上", tag: "mas" },
  { day: 7, life: 30, cap: "MASTER 或以上", tag: "mas" },
  { day: 10, life: 50, cap: "MASTER 或以上", tag: "mas" },
  { day: 14, life: 100, cap: "EXPERT 或以上", tag: "exp" },
  { day: 21, life: 999, cap: "BASIC 或以上", tag: "bas" },
] as const;

export const RULES = [
  "需要先发现对应入口并取得钥匙才能开始挑战",
  "国服 LIFE 随着开放时间逐渐放宽",
  "第1～2曲通常随机，第3曲固定门曲",
] as const;

/** Songs missing from maidata.json; levels taken from diving-fish music_data. */
const EXTRA_SONGS: Record<string, GuideSong> = {
  宙天: {
    id: 1753,
    title: "宙天",
    artist: "t+pazolite vs かねこちはる",
    category: "舞萌",
    version: cnVersionFromJp("maimai でらっくす PRiSM"),
    imageFile: "/kaleidxscope/jackets/1753.png",
    chart: "dx",
    levels: { bas: "6", adv: "8+", exp: "13", mas: "14+" },
  },
  Åntinomiε: {
    id: 1809,
    title: "Åntinomiε",
    artist: "ああ…翡翠茶漬け…",
    category: "舞萌",
    version: cnVersionFromJp("maimai でらっくす PRiSM PLUS"),
    imageFile: "/kaleidxscope/jackets/1809.png",
    chart: "dx",
    levels: { bas: "6", adv: "9", exp: "12+", mas: "14+" },
  },
  "FLΛME/FRΦST": {
    id: 1814,
    title: "FLΛME/FRΦST",
    artist: "FANTAGIRAFF",
    category: "舞萌",
    version: cnVersionFromJp("maimai でらっくす PRiSM PLUS"),
    imageFile: "/kaleidxscope/jackets/1814.png",
    chart: "dx",
    levels: { bas: "5", adv: "8", exp: "12+", mas: "14+" },
  },
  "World's end BLACKBOX": {
    id: 11818,
    title: "World's end BLACKBOX",
    artist: "打打だいず",
    category: "舞萌",
    version: cnVersionFromJp("maimai でらっくす PRiSM PLUS"),
    imageFile: "/kaleidxscope/jackets/11818.png",
    chart: "dx",
    levels: { bas: "7+", adv: "10", exp: "13", mas: "14+" },
  },
};

const byTitle = new Map<string, Song>(songs.map((s) => [s.title, s]));

export function resolveGuideSong(id: number, title: string): GuideSong {
  const local = byTitle.get(title);
  if (local) {
    const { chart, levels } = levelsFromSong(local);
    return {
      id,
      title: local.title,
      artist: local.artist,
      category: local.category,
      version: local.version,
      imageFile: local.image_file,
      chart,
      levels,
    };
  }
  const extra = EXTRA_SONGS[title];
  if (extra) return { ...extra, id: extra.id || id };
  return {
    id,
    title,
    artist: "",
    category: "",
    version: "",
    chart: "dx",
    levels: {},
  };
}

export const DOORS: DoorDef[] = [
  {
    id: "blue",
    pill: "青门",
    title: "青の扉",
    area: "青春エリア",
    accent: "#4d8bff",
    wash: "color-mix(in oklab, #7ec8f0 28%, white)",
    gate: "/kaleidxscope/gates/blue.png",
    emblem: "/kaleidxscope/emblems/blue.png",
    discover: "完走 スカイストリートちほー6",
    key: "2026.1.23 后，将青春エリア至スカイストリートちほー6 的 29 首曲目各游玩一次（不限难度；TRACK SKIP / Perfect Challenge 失败也算；段位认定不算）。单人游玩大约需要 10 pc，双人游玩大约需要 8 pc。",
    openShort: "完走 スカイストリートちほー6",
    keyShort: "钥匙 29 首各打一遍",
    track1: "青春エリア随机",
    track2: "青春エリア Perfect Challenge 随机",
    reward: REWARD,
    doorSongId: 1740,
    doorSongTitle: "果ての空、僕らが見た光。",
    keySongs: [
      { id: 1009, title: "STEREOSCAPE" },
      { id: 1008, title: "Crazy Circle" },
      { id: 1100, title: "シエルブルーマルシェ" },
      { id: 1097, title: "ブレインジャックシンドローム" },
      { id: 1098, title: "共鳴" },
      { id: 1099, title: "Ututu" },
      { id: 1163, title: "REAL VOICE" },
      { id: 1162, title: "ユメヒバナ" },
      { id: 1161, title: "オリフィス" },
      { id: 1164, title: "パラボラ" },
      { id: 1228, title: "星めぐり、果ての君へ。" },
      { id: 1229, title: "スローアライズ" },
      { id: 1231, title: "生命不詳" },
      { id: 1230, title: "チエルカ／エソテリカ" },
      { id: 1463, title: "RIFFRAIN" },
      { id: 1464, title: "Falling" },
      { id: 1465, title: "ピリオドサイン" },
      { id: 1466, title: "群青シグナル" },
      { id: 1538, title: "アンバークロニクル" },
      { id: 1539, title: "リフヴェイン" },
      { id: 1541, title: "宵の鳥" },
      { id: 1540, title: "Kairos" },
      { id: 1620, title: "フェイクフェイス・フェイルセイフ" },
      { id: 1622, title: "シックスプラン" },
      { id: 1623, title: "フタタビ" },
      { id: 1621, title: "ふらふらふら、" },
      { id: 1737, title: "パラドクスイヴ" },
      { id: 1738, title: "YKWTD" },
      { id: 1739, title: "184億回のマルチトニック" },
    ],
  },
  {
    id: "white",
    pill: "白门",
    title: "白の扉",
    area: "神様エリア",
    accent: "#e8e4f8",
    wash: "color-mix(in oklab, #f0e6c4 42%, white)",
    gate: "/kaleidxscope/gates/white.png",
    emblem: "/kaleidxscope/emblems/white.png",
    discover: "完走 天界ちほー8",
    key: "装备名牌框「Latent Kingdom」（NET 商店 1500 mai mile），并在同一 credit 内只游玩大国奏音曲目且不重复。",
    openShort: "完走 天界ちほー8",
    keyShort: "钥匙 Latent Kingdom 框 + 一 cred 大国奏音曲",
    track1: "神様エリア随机",
    track2: "神様エリア Perfect Challenge，以及 TEmPTaTiON、封焔の135秒",
    reward: REWARD,
    doorSongId: 1745,
    doorSongTitle: "氷滅の135小節",
    keySongs: [
      { id: 1102, title: "封焔の135秒" },
      { id: 1234, title: "ほしぞらスペクタクル" },
      { id: 1300, title: "U&iVERSE -銀河鸞翔-" },
      { id: 1529, title: "ツムギボシ" },
      { id: 1542, title: "ここからはじまるプロローグ。 (Kanon Remix)" },
      { id: 1612, title: "Latent Kingdom" },
    ],
  },
  {
    id: "purple",
    pill: "紫门",
    title: "紫の扉",
    area: "黒薔薇エリア",
    accent: "#8b4fd1",
    wash: "color-mix(in oklab, #d4b8f2 36%, white)",
    gate: "/kaleidxscope/gates/purple.png",
    emblem: "/kaleidxscope/emblems/purple.png",
    discover: "完走 BLACK ROSEちほー10",
    key: "将任意 アウル 设为旅行伙伴，并在同一 credit 内只游玩言ノ葉 Project（任一季）且不重复。",
    openShort: "完走 BLACK ROSEちほー10",
    keyShort: "钥匙 アウル队长 + 言ノ葉曲 (国服)",
    track1: "言ノ葉 Project S1 随机",
    track2: "言ノ葉 Project S2（BLACK ROSE）随机",
    reward: REWARD,
    doorSongId: 1749,
    doorSongTitle: "有明/Ariake",
    keySongs: [
      { id: 328, title: "言ノ葉カルマ" },
      { id: 403, title: "悪戯" },
      { id: 457, title: "言ノ葉遊戯" },
      { id: 458, title: "りばーぶ" },
      { id: 532, title: "洗脳" },
      { id: 533, title: "Barbed Eye" },
      { id: 559, title: "空威張りビヘイビア" },
      { id: 568, title: "分からない" },
      { id: 613, title: "天国と地獄 -言ノ葉リンネ-" },
      { id: 626, title: "相思創愛" },
      { id: 673, title: "咲キ誇レ常世ノ華" },
      { id: 1001, title: "BLACK ROSE" },
      { id: 1749, title: "有明/Ariake" },
    ],
  },
  {
    id: "black",
    pill: "黒门",
    title: "黒の扉",
    area: "終末エリア",
    accent: "#3a3050",
    wash: "color-mix(in oklab, #9eb4c8 28%, white)",
    gate: "/kaleidxscope/gates/black.png",
    emblem: "/kaleidxscope/emblems/black.png",
    discover: "完走 メトロポリスちほー9",
    key: "2026.4.28 后，将下列 11 首 KING of Performai 曲目各游玩一次。",
    openShort: "完走 メトロポリスちほー9",
    keyShort: "钥匙 KoP 相关曲各打一遍",
    track1: "終末エリア随机",
    track2:
      "終末エリア Perfect Challenge，以及 Blows Up Everything、STEEL TRANSONIC",
    reward: REWARD,
    doorSongId: 1753,
    doorSongTitle: "宙天",
    keySongs: [
      { id: 1023, title: "Blows Up Everything" },
      { id: 1106, title: "Valsqotch" },
      { id: 1221, title: '≠彡"/了→' },
      { id: 1222, title: "BREaK! BREaK! BREaK!" },
      { id: 1300, title: "U&iVERSE -銀河鸞翔-" },
      { id: 1374, title: "GIGANTØMAKHIA" },
      { id: 1458, title: "Rising on the horizon" },
      { id: 1523, title: "ViRTUS" },
      { id: 1619, title: "KHYMΞXΛ" },
      { id: 1663, title: "系ぎて" },
      { id: 1746, title: "Divide et impera!" },
    ],
  },
  {
    id: "yellow",
    pill: "黄门",
    title: "黄の扉",
    area: "はじまりエリア",
    accent: "#ffd23c",
    wash: "color-mix(in oklab, #f3d56a 34%, white)",
    gate: "/kaleidxscope/gates/yellow.png",
    emblem: "/kaleidxscope/emblems/yellow.png",
    discover: "完走 なないろちほー",
    key: "使用随机选曲命中任意一世代主题曲（下列 12 首）。",
    openShort: "完走 なないろちほー",
    keyShort: "钥匙 随机选曲打中版本主题曲",
    track1: "はじまりエリア随机",
    track2: "はじまりエリア Perfect Challenge 随机",
    reward: REWARD,
    doorSongId: 1809,
    doorSongTitle: "Åntinomiε",
    keySongs: [
      { id: 1003, title: "でらっくmaimai♪てんてこまい!" },
      { id: 1095, title: "絡めトリック利己ライザー" },
      { id: 1152, title: "ぼくたちいつでも　しゅわっしゅわ！" },
      { id: 1224, title: "Paradisoda" },
      { id: 1296, title: "とびだせ！TO THE COSMIC!!" },
      { id: 1375, title: "ミルキースター・シューティングスター" },
      { id: 1452, title: "ホシシズク" },
      { id: 1529, title: "ツムギボシ" },
      { id: 1608, title: "NOIZY BOUNCE" },
      { id: 1669, title: "エスオーエス" },
      { id: 1736, title: "プリズム△▽リズム" },
      { id: 1806, title: "Fraq" },
    ],
  },
  {
    id: "red",
    pill: "赤门",
    title: "赤の扉",
    area: "世界樹エリア",
    accent: "#ff4d6d",
    wash: "color-mix(in oklab, #f4b0c0 32%, white)",
    gate: "/kaleidxscope/gates/red.png",
    emblem: "/kaleidxscope/emblems/red.png",
    discover: "完走 ドラゴンちほー4",
    key: "2026.8.5 后，将下列 10 首龙 / 如龙曲目各游玩一次。",
    openShort: "完走 ドラゴンちほー4",
    keyShort: "钥匙 龙曲 + 如龙曲各打一遍",
    track1: "世界樹エリア随机",
    track2: "世界樹エリア Perfect Challenge，以及 一か罰",
    reward: REWARD,
    doorSongId: 1814,
    doorSongTitle: "FLΛME/FRΦST",
    keySongs: [
      { id: 1336, title: "ドラゴンエネルギー" },
      { id: 453, title: "Garden Of The Dragon" },
      { id: 339, title: "DRAGONLADY" },
      { id: 1852, title: "好きな惣菜発表ドラゴン" },
      { id: 213, title: "KONNANじゃないっ！" },
      { id: 271, title: "Brand-new Japanesque" },
      { id: 270, title: "Outlaw's Lullaby" },
      { id: 337, title: "鼓動" },
      { id: 212, title: "神室雪月花" },
      { id: 1504, title: "ばかみたい【Taxi Driver Edition】" },
    ],
  },
  {
    id: "prism",
    pill: "棱镜塔",
    title: "プリズムタワー",
    area: "プリズムエリア",
    accent: "#5ec4dc",
    wash: "color-mix(in oklab, #c4b0f2 18%, #7ee0d6 16%, white)",
    gate: "/kaleidxscope/gates/prism.png",
    emblem: "/kaleidxscope/emblems/prism.png",
    discover: "完走 7sRefちほー4",
    key: "通关青・白・紫・黒・黄・赤六扇门，收集碎片后获得マスターキー（万能钥匙）。发现棱镜塔与万能钥匙都齐了，才能在 KALEIDXSCOPE 中选择プリズムタワー。",
    openShort: "完走 7sRefちほー4",
    keyShort: "通关前面六扇门",
    track1: "7sRefちほー 解禁/课题曲随机（ヨミビトシラズ 不出现）",
    track2: "7sRefちほー Perfect Challenge 随机",
    reward:
      "解禁 World's end BLACKBOX 至通常模式。通关棱镜塔后，会开放下一场 KALEIDXSCOPE 挑战。",
    doorSongId: 11818,
    doorSongTitle: "World's end BLACKBOX",
    timing: "10月4号后(预计)",
    keyNote:
      "下列为六扇 Stage-1 门曲（碎片来源）。通关对应的门即可，不必把这些曲再当钥匙曲打一遍。",
    keyIcon: "/kaleidxscope/key-master.png",
    keySongs: [
      { id: 1740, title: "果ての空、僕らが見た光。" },
      { id: 1745, title: "氷滅の135小節" },
      { id: 1749, title: "有明/Ariake" },
      { id: 1753, title: "宙天" },
      { id: 1809, title: "Åntinomiε" },
      { id: 1814, title: "FLΛME/FRΦST" },
    ],
  },
];

export function doorById(id: DoorId) {
  return DOORS.find((d) => d.id === id) ?? DOORS[0];
}

export function doorSong(door: DoorDef): GuideSong {
  return resolveGuideSong(door.doorSongId, door.doorSongTitle);
}

export function keySongsOf(door: DoorDef): GuideSong[] {
  return door.keySongs.map((s) => resolveGuideSong(s.id, s.title));
}
