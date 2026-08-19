import { Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { SongCard } from "@/components/song-card";
import { SongDialog } from "@/components/song-dialog";
import { StreamIn } from "@/components/stream-in";
import {
  CATEGORIES,
  VERSION_GROUPS,
  hasDx,
  hasStd,
  matchesQuery,
  songs,
  type Song,
} from "@/data/songs";
import { cn } from "@/lib/utils";

const PAGE = 24;

type ChartFilter = "all" | "dx" | "std";

export function SongBrowser({
  initialQuery = "",
  initialCat = "全部",
}: {
  initialQuery?: string;
  initialCat?: string;
}) {
  const [q, setQ] = useState(initialQuery);
  const [cat, setCat] = useState(initialCat);
  const [ver, setVer] = useState("全部");
  const [chart, setChart] = useState<ChartFilter>("all");
  const [visible, setVisible] = useState(PAGE);
  const [active, setActive] = useState<Song | null>(null);

  const filtered = useMemo(() => {
    return songs.filter((s) => {
      if (!matchesQuery(s, q)) return false;
      if (cat !== "全部" && s.category !== cat) return false;
      if (ver !== "全部" && s.version !== ver) return false;
      if (chart === "dx" && !hasDx(s)) return false;
      if (chart === "std" && !hasStd(s)) return false;
      return true;
    });
  }, [q, cat, ver, chart]);

  const shown = filtered.slice(0, visible);

  return (
    <section>
      <div className="flex flex-col gap-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setVisible(PAGE);
            }}
            placeholder="搜索曲名、艺术家、版本…"
            className="h-12 w-full rounded-full bg-white/75 pl-11 pr-4 text-sm text-ink shadow-card outline-none backdrop-blur-md placeholder:text-faint focus:shadow-card-hover"
          />
        </label>

        <div className="flex items-center gap-2 text-xs font-medium text-muted">
          <SlidersHorizontal className="size-3.5" />
          筛选
          <span className="tabular-nums text-ink">{filtered.length}</span>
          首
        </div>

        <ChipRow
          items={["全部", ...CATEGORIES]}
          value={cat}
          onChange={(v) => {
            setCat(v);
            setVisible(PAGE);
          }}
        />
        <ChipRow
          items={["全部", ...VERSION_GROUPS]}
          value={ver}
          onChange={(v) => {
            setVer(v);
            setVisible(PAGE);
          }}
        />
        <div className="flex gap-1.5">
          {(
            [
              ["all", "全部谱面"],
              ["dx", "DX"],
              ["std", "标准"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setChart(id);
                setVisible(PAGE);
              }}
              className={cn(
                "h-9 rounded-full px-3.5 text-xs font-medium transition-colors",
                chart === id
                  ? "bg-ink text-deep-fg"
                  : "bg-white/75 text-muted shadow-card hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted">
          没有符合条件的曲目，试试换个关键词。
        </p>
      ) : (
        <div className="mt-6 grid auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((song, i) => (
            <StreamIn
              key={`${song.title}-${song.image_file}`}
              index={i % PAGE}
              className="h-full"
            >
              <SongCard song={song} onOpen={setActive} />
            </StreamIn>
          ))}
        </div>
      )}

      {visible < filtered.length && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((n) => n + PAGE)}
            className="h-11 rounded-full bg-white/75 px-6 text-sm font-medium text-ink shadow-card backdrop-blur-md hover:shadow-card-hover"
          >
            加载更多
          </button>
        </div>
      )}

      <SongDialog song={active} onClose={() => setActive(null)} />
    </section>
  );
}

function ChipRow({
  items,
  value,
  onChange,
}: {
  items: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onChange(item)}
          className={cn(
            "h-9 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors",
            value === item
              ? "bg-pink text-white"
              : "bg-white/75 text-muted shadow-card hover:text-ink",
          )}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
