import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Dices,
  FileJson,
  ListChecks,
  ListX,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CoverArt } from "@/components/cover-art";
import { LevelPills } from "@/components/level-pills";
import { Button } from "@/components/ui/button";
import {
  ALL_LEVELS,
  ALL_VERSIONS,
  CATEGORIES,
  DIFFS,
  EMPTY_FILTERS,
  filterSongs,
  pickRandom,
  songKey,
  songs,
  type DiffKey,
  type Song,
  type SongFilters,
} from "@/data/songs";
import { cn } from "@/lib/utils";

const IDLE_SPEED = 28;
const SPIN_SPEED = 2500;
const STOP_EASE = 3;
const STOP_MS = 6600;
const ITEM_GAP = 10;
const COVER_NORMAL = 104;
const COVER_BIG = 156;
const REEL_TITLE_H = 26;

type Phase = "idle" | "spinning" | "stopping" | "landed";

type HistoryItem = {
  id: string;
  song: Song;
  at: number;
};

const HIST_FADE_MS = 280;
const HIST_SLIDE_MS = 340;
const HIST_STAGGER_MS = 90;
// Must stay in step with the card's own opacity/scale transition below, which
// is what actually plays before the element unmounts.
const CARD_EXIT_MS = 320;
const REFLOW_MS = 340;
const REFLOW_MIN_PX = 12;
// How much a wrapping card swells at the midpoint of its flight, so it reads as
// passing over the cards travelling the other way rather than through them.
const WRAP_LIFT = 1.08;

// FLIP has to read the new layout before the browser paints it, and the server
// never animates anything.
const useIsomorphicLayoutEffect =
  typeof document === "undefined" ? useEffect : useLayoutEffect;

function toggleValue<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function sampleLoop(pool: Song[], shuffle: boolean, count = 24): Song[] {
  if (pool.length === 0) return [];
  const n = Math.max(count, pool.length);
  const picks: Song[] = [];
  for (let i = 0; i < n; i += 1) {
    picks.push(pool[i % pool.length]);
  }
  if (shuffle) {
    for (let i = picks.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = picks[i];
      picks[i] = picks[j] ?? picks[0];
      picks[j] = tmp ?? picks[0];
    }
  }
  return [...picks, ...picks];
}

function pickFrom(pool: Song[]) {
  return pool[Math.floor(Math.random() * pool.length)] ?? pool[0];
}

function nextInOrder(pool: Song[], prev: Song | undefined) {
  if (pool.length === 0) return prev as Song;
  if (!prev) return pool[0];
  const i = pool.findIndex((s) => songKey(s) === songKey(prev));
  return pool[i < 0 ? 0 : (i + 1) % pool.length];
}

function onlyFromPool(list: Song[], pool: Song[]) {
  if (pool.length === 0) return [];
  const allowed = new Set(pool.map(songKey));
  return list.map((s) => (allowed.has(songKey(s)) ? s : pickFrom(pool)));
}

function easeStop(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** STOP_EASE;
}

type PoolEntry = { title: string; image_file: string };

type DrawConfig = {
  v: 1;
  pool: PoolEntry[];
};

/** Accepts both the current `pool` field and the legacy `selected` one. */
function parseDrawConfig(raw: string): DrawConfig {
  const data = JSON.parse(raw) as Record<string, unknown>;
  const list = Array.isArray(data.pool)
    ? data.pool
    : Array.isArray(data.selected)
      ? data.selected
      : [];
  const pool = list.flatMap((item): PoolEntry[] => {
    if (!item || typeof item !== "object") return [];
    const row = item as { title?: unknown; image_file?: unknown };
    if (typeof row.title !== "string" || typeof row.image_file !== "string") {
      return [];
    }
    return [{ title: row.title, image_file: row.image_file }];
  });
  return { v: 1, pool };
}

export function RandomDraw() {
  const [filters, setFilters] = useState<SongFilters>(EMPTY_FILTERS);
  const [phase, setPhase] = useState<Phase>("idle");
  const [strip, setStrip] = useState<Song[]>([]);
  const [winner, setWinner] = useState<Song | null>(null);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [shownResult, setShownResult] = useState<Song | null>(null);
  const [showPool, setShowPool] = useState(true);
  const [filteredShown, setFilteredShown] = useState(40);
  const [poolShown, setPoolShown] = useState(40);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [enabledPicked, setEnabledPicked] = useState<Set<string>>(() => new Set());
  const [exitingPool, setExitingPool] = useState<Set<string>>(() => new Set());
  const [shuffleReel, setShuffleReel] = useState(true);
  const [bigCover, setBigCover] = useState(false);
  const [allowRepeatedDraws, setAllowRepeatedDraws] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [configMsg, setConfigMsg] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [leaving, setLeaving] = useState<Record<string, "fade" | "out">>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const leavingIdsRef = useRef(new Set<string>());

  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const phaseRef = useRef<Phase>("idle");
  const reduceRef = useRef(false);
  const stripLenRef = useRef(0);
  const poolRef = useRef<Song[]>([]);
  const shuffleRef = useRef(true);
  const allowRepeatedDrawsRef = useRef(true);
  const disableDrawnFromPoolRef = useRef<(song: Song) => void>(() => undefined);
  const coverRef = useRef(COVER_NORMAL);
  const stepRef = useRef(COVER_NORMAL + ITEM_GAP);
  const clearResultRef = useRef<number>(undefined);
  const spinRef = useRef<{
    from: number;
    to: number;
    start: number;
    duration: number;
    song: Song;
  } | null>(null);

  const filtered = useMemo(() => filterSongs(songs, filters), [filters]);
  const pool = useMemo(
    () => songs.filter((s) => picked.has(songKey(s))),
    [picked],
  );
  const drawPool = useMemo(
    () => pool.filter((s) => enabledPicked.has(songKey(s))),
    [pool, enabledPicked],
  );
  // Songs mid-fade-out are already out of `pool` (so they cannot be drawn) but
  // stay in the rendered list, in their own slot, until the transition ends.
  const poolView = useMemo(
    () =>
      exitingPool.size === 0
        ? pool
        : songs.filter((s) => {
            const key = songKey(s);
            return picked.has(key) || exitingPool.has(key);
          }),
    [pool, picked, exitingPool],
  );
  const coverSize = bigCover ? COVER_BIG : COVER_NORMAL;
  poolRef.current = drawPool;
  shuffleRef.current = shuffleReel;
  allowRepeatedDrawsRef.current = allowRepeatedDraws;
  disableDrawnFromPoolRef.current = disableDrawnFromPool;
  coverRef.current = coverSize;
  stepRef.current = coverSize + ITEM_GAP;
  const busy = phase === "spinning" || phase === "stopping";

  // The reel is the page's biggest list (~48 covers, each with its own
  // lazy-load observer). Editing the pool must not re-render it, or the frame
  // that the pool's own remove animation starts on drops.
  const reelItems = useMemo(
    () =>
      strip.map((song, i) => (
        <div
          key={`${song.image_file}-${i}`}
          data-reel-item
          className={cn(
            "relative shrink-0 overflow-hidden rounded-2xl bg-white/10",
            phase === "landed" && i === winnerIndex && "ring-4 ring-pink",
          )}
          style={{ width: coverSize }}
        >
          <CoverArt
            song={song}
            className="block aspect-square w-full outline-none"
          />
          <p
            className="truncate px-1.5 text-center text-[11px] font-medium text-deep-fg"
            style={{ lineHeight: `${REEL_TITLE_H}px` }}
          >
            {song.title}
          </p>
        </div>
      )),
    [strip, phase, winnerIndex, coverSize],
  );

  useEffect(() => {
    setFilteredShown(40);
  }, [filters]);

  useEffect(() => {
    reduceRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    if (phase !== "idle") return;
    const rebuild = () => {
      setStrip(sampleLoop(poolRef.current, shuffleRef.current));
      offsetRef.current = 0;
      applyOffset(0);
    };
    // Rebuilding the reel replaces ~48 covers, each with its own lazy-load
    // observer, which stalls a frame. Editing the pool must not pay that cost
    // on the very frame its own remove animation starts on, so let the edit
    // settle first. The first fill has nothing to stutter and fills at once.
    if (stripLenRef.current === 0) {
      rebuild();
      return;
    }
    const id = window.setTimeout(rebuild, CARD_EXIT_MS + REFLOW_MS + 80);
    return () => window.clearTimeout(id);
  }, [drawPool, phase, shuffleReel]);

  useEffect(() => {
    stripLenRef.current = strip.length;
    applyOffset(offsetRef.current);
  }, [strip]);

  // Resizing the reel would slide the landed winner away from the pointer.
  useEffect(() => {
    if (phaseRef.current !== "landed" || winnerIndex === null) return;
    const { viewW, itemW, step } = measure();
    const to = winnerIndex * step - (viewW / 2 - itemW / 2);
    offsetRef.current = to;
    applyOffset(to);
  }, [coverSize, winnerIndex]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last);
      last = now;
      const current = phaseRef.current;

      if (current === "idle" || current === "spinning") {
        if (!(current === "idle" && reduceRef.current)) {
          const speed = current === "spinning" ? SPIN_SPEED : IDLE_SPEED;
          offsetRef.current += (speed * dt) / 1000;
        }
        const loopItems = Math.max(1, Math.floor(stripLenRef.current / 2));
        const loop = stepRef.current * loopItems;
        if (loop > 0 && offsetRef.current >= loop) {
          offsetRef.current %= loop;
        }
        applyOffset(offsetRef.current);
      } else if (current === "stopping" && spinRef.current) {
        const { from, to, start, duration, song } = spinRef.current;
        const t = Math.min(1, (now - start) / duration);
        offsetRef.current = from + (to - from) * easeStop(t);
        applyOffset(offsetRef.current);
        if (t >= 1) {
          offsetRef.current = to;
          applyOffset(to);
          phaseRef.current = "landed";
          setPhase("landed");
          setResultOpen(true);
          setHistory((prev) => [
            ...prev,
            { id: `${Date.now()}-${songKey(song)}`, song, at: Date.now() },
          ]);
          disableDrawnFromPoolRef.current(song);
          spinRef.current = null;
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  function applyOffset(value: number) {
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${-value}px, 0, 0)`;
    }
  }

  function measure() {
    const rect = viewportRef.current?.getBoundingClientRect();
    const viewW = rect && rect.width > 80 ? rect.width : 720;
    return { viewW, itemW: coverRef.current, step: stepRef.current };
  }

  function startSpin() {
    if (phaseRef.current === "spinning" || phaseRef.current === "stopping") return;
    if (poolRef.current.length === 0) return;
    if (reduceRef.current) {
      const next = pickRandom(poolRef.current);
      if (!next) return;
      setWinner(next);
      setShownResult(next);
      setResultOpen(true);
      setWinnerIndex(0);
      setStrip([next]);
      offsetRef.current = 0;
      applyOffset(0);
      phaseRef.current = "landed";
      setPhase("landed");
      setHistory((prev) => [
        ...prev,
        { id: `${Date.now()}-${songKey(next)}`, song: next, at: Date.now() },
      ]);
      disableDrawnFromPoolRef.current(next);
      return;
    }
    setResultOpen(false);
    setWinnerIndex(null);
    // Keeps the previous winner on screen while the reel picks up speed. Held
    // in a ref because `requestStop` publishes the next winner as soon as the
    // player hits stop, which can happen before this fires.
    window.clearTimeout(clearResultRef.current);
    clearResultRef.current = window.setTimeout(() => {
      if (phaseRef.current !== "landed") setShownResult(null);
    }, 720);
    const nextStrip = sampleLoop(poolRef.current, shuffleRef.current);
    setStrip(nextStrip);
    const loop = stepRef.current * Math.max(1, Math.floor(nextStrip.length / 2));
    offsetRef.current = loop > 0 ? offsetRef.current % loop : 0;
    applyOffset(offsetRef.current);
    phaseRef.current = "spinning";
    setPhase("spinning");
  }

  function requestStop() {
    if (phaseRef.current !== "spinning") return;
    const source = poolRef.current;
    const next = pickRandom(source);
    if (!next) return;

    const { viewW, itemW, step } = measure();
    const from = offsetRef.current;
    const idealDist = (SPIN_SPEED * STOP_MS) / 1000 / STOP_EASE;
    const winIdx = Math.max(
      Math.floor(from / step) + 10,
      Math.round((from + idealDist + viewW / 2 - itemW / 2) / step),
    );
    const jitter = (Math.random() - 0.5) * itemW * 0.18;
    const to = winIdx * step - (viewW / 2 - itemW / 2) + jitter;
    const actualDist = Math.max(step * 8, to - from);
    const duration = Math.max(3600, (STOP_EASE * actualDist * 1000) / SPIN_SPEED);

    setStrip((prev) => {
      const shuffle = shuffleRef.current;
      const sanitized = onlyFromPool(prev, source);
      const copy = sanitized.length
        ? sanitized
        : sampleLoop(source, shuffle);
      while (copy.length <= winIdx + 8) {
        copy.push(
          shuffle
            ? pickFrom(source)
            : nextInOrder(source, copy[copy.length - 1]),
        );
      }
      copy[winIdx] = next;
      return copy;
    });

    spinRef.current = { from, to, start: performance.now(), duration, song: next };
    setWinner(next);
    window.clearTimeout(clearResultRef.current);
    setShownResult(next);
    setWinnerIndex(winIdx);
    phaseRef.current = "stopping";
    setPhase("stopping");
  }

  function onDrawClick() {
    const current = phaseRef.current;
    if (current === "spinning") requestStop();
    else if (current === "idle" || current === "landed") startSpin();
  }

  function resetFilters() {
    if (busy) return;
    setFilters(EMPTY_FILTERS);
    setWinner(null);
    setShownResult(null);
    setResultOpen(false);
    setWinnerIndex(null);
    setPhase("idle");
    phaseRef.current = "idle";
  }

  /** Holds keys in the rendered pool for one transition after they leave it. */
  function fadeOutOfPool(keys: string[]) {
    if (keys.length === 0) return;
    setExitingPool((prev) => {
      const next = new Set(prev);
      for (const key of keys) next.add(key);
      return next;
    });
    window.setTimeout(() => {
      setExitingPool((prev) => {
        const next = new Set(prev);
        for (const key of keys) next.delete(key);
        return next;
      });
    }, CARD_EXIT_MS);
  }

  function togglePick(key: string) {
    if (picked.has(key)) {
      setPicked((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      setEnabledPicked((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      fadeOutOfPool([key]);
    } else {
      setPicked((prev) => new Set(prev).add(key));
      setEnabledPicked((prev) => new Set(prev).add(key));
    }
  }

  function pickAllFiltered() {
    setPicked((prev) => {
      const next = new Set(prev);
      for (const s of filtered) next.add(songKey(s));
      return next;
    });
    setEnabledPicked((prev) => {
      const next = new Set(prev);
      for (const s of filtered) next.add(songKey(s));
      return next;
    });
  }

  function invertFiltered() {
    const keys = filtered.map(songKey);
    setPicked((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        if (next.has(key)) next.delete(key);
        else next.add(key);
      }
      return next;
    });
    setEnabledPicked((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        if (picked.has(key)) next.delete(key);
        else next.add(key);
      }
      return next;
    });
    fadeOutOfPool(keys.filter((key) => picked.has(key)));
  }

  function clearPool() {
    const keys = [...picked];
    if (keys.length === 0) return;
    setPicked(new Set());
    setEnabledPicked(new Set());
    fadeOutOfPool(keys);
    setPoolShown(40);
    setConfigMsg("已清空抽选池");
  }

  function togglePoolSongEnabled(key: string) {
    setEnabledPicked((prev) => {
      if (!picked.has(key)) return prev;
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function selectAllPoolSongs() {
    setEnabledPicked(new Set(picked));
  }

  function invertPoolSongSelection() {
    setEnabledPicked((prev) => {
      const next = new Set<string>();
      for (const key of picked) {
        if (!prev.has(key)) next.add(key);
      }
      return next;
    });
  }

  function disableDrawnFromPool(song: Song) {
    if (allowRepeatedDrawsRef.current) return;
    const key = songKey(song);
    setEnabledPicked((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }

  function exportConfig() {
    const payload: DrawConfig = {
      v: 1,
      pool: pool.map((s) => ({
        title: s.title,
        image_file: s.image_file,
      })),
    };
    const text = `${JSON.stringify(payload, null, 2)}\n`;
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "maimai-draw-config.json";
    a.click();
    URL.revokeObjectURL(url);
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    setConfigMsg(
      `已导出抽选池 ${payload.pool.length.toLocaleString("zh-CN")} 首`,
    );
  }

  function applyImportedText(raw: string) {
    try {
      const cfg = parseDrawConfig(raw);
      const known = new Set(songs.map(songKey));
      const next = new Set(
        cfg.pool
          .map((s) => `${s.title}::${s.image_file}`)
          .filter((key) => known.has(key)),
      );
      setPicked(next);
      setEnabledPicked(next);
      setExitingPool(new Set());
      setPoolShown(40);
      setShowPool(true);
      setWinner(null);
      setShownResult(null);
      setResultOpen(false);
      setWinnerIndex(null);
      setPhase("idle");
      phaseRef.current = "idle";
      setImportOpen(false);
      setImportText("");
      setConfigMsg(`已导入，抽选池 ${next.size.toLocaleString("zh-CN")} 首`);
    } catch {
      setConfigMsg("JSON 无效，请检查后再试");
    }
  }

  function importConfig() {
    applyImportedText(importText);
  }

  function leaveHistoryItem(id: string, delay = 0) {
    if (leavingIdsRef.current.has(id)) return;
    leavingIdsRef.current.add(id);
    window.setTimeout(() => {
      setLeaving((m) => ({ ...m, [id]: "fade" }));
    }, delay);
    window.setTimeout(() => {
      setLeaving((m) => ({ ...m, [id]: "out" }));
    }, delay + HIST_FADE_MS);
    window.setTimeout(() => {
      setHistory((prev) => prev.filter((h) => h.id !== id));
      setLeaving((m) => {
        const next = { ...m };
        delete next[id];
        return next;
      });
      leavingIdsRef.current.delete(id);
    }, delay + HIST_FADE_MS + HIST_SLIDE_MS);
  }

  function clearHistory() {
    history.forEach((item, i) => leaveHistoryItem(item.id, i * HIST_STAGGER_MS));
  }

  function onPickConfigFile(file: File | undefined) {
    if (!file) return;
    void file
      .text()
      .then((text) => {
        setImportText(text);
        applyImportedText(text);
      })
      .catch(() => setConfigMsg("无法读取这个文件"));
  }

  const buttonLabel =
    phase === "spinning"
      ? "抽选中, 请点击停止"
      : phase === "stopping"
        ? "即将揭晓..."
        : winner
          ? "再抽一次"
          : "开始抽选";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
        RANDOM
      </p>
      <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
        随机抽歌
      </h1>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        筛选歌曲，将歌曲添加进抽选池，再从里面抽出一首。默认是全曲库。
      </p>

      <section className="mt-8 rounded-2xl bg-white/70 p-4 shadow-card backdrop-blur-md sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <SlidersHorizontal className="size-4 text-pink" />
            设置筛选条件
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted hover:bg-white/80 hover:text-ink"
          >
            <RotateCcw className="size-3.5" />
            重置
          </button>
        </div>

        <label className="relative mt-4 block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            value={filters.query}
            disabled={busy}
            onChange={(e) =>
              setFilters((f) => ({ ...f, query: e.target.value }))
            }
            placeholder="搜索曲名、艺术家…"
            className="h-11 w-full rounded-full bg-white/80 pl-11 pr-4 text-sm text-ink shadow-card outline-none placeholder:text-faint focus:shadow-card-hover"
          />
        </label>

        <FilterLabel>谱面类型</FilterLabel>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(
            [
              ["all", "全部"],
              ["dx", "DX"],
              ["std", "标准"],
            ] as const
          ).map(([id, label]) => (
            <Chip
              key={id}
              active={filters.chart === id}
              disabled={busy}
              onClick={() => setFilters((f) => ({ ...f, chart: id }))}
            >
              {label}
            </Chip>
          ))}
        </div>

        <FilterLabel>难度</FilterLabel>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DIFFS.map((d) => (
            <Chip
              key={d.key}
              active={filters.diffs.includes(d.key)}
              disabled={busy}
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  diffs: toggleValue<DiffKey>(f.diffs, d.key),
                }))
              }
            >
              {d.label}
            </Chip>
          ))}
        </div>

        <FilterLabel>等级</FilterLabel>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {ALL_LEVELS.map((lv) => (
            <Chip
              key={lv}
              active={filters.levels.includes(lv)}
              disabled={busy}
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  levels: toggleValue(f.levels, lv),
                }))
              }
            >
              {lv}
            </Chip>
          ))}
        </div>

        <FilterLabel>分类</FilterLabel>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <Chip
              key={cat}
              active={filters.categories.includes(cat)}
              disabled={busy}
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  categories: toggleValue(f.categories, cat),
                }))
              }
            >
              {cat}
            </Chip>
          ))}
        </div>

        <FilterLabel>版本</FilterLabel>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {ALL_VERSIONS.map((ver) => (
            <Chip
              key={ver}
              active={filters.versions.includes(ver)}
              disabled={busy}
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  versions: toggleValue(f.versions, ver),
                }))
              }
            >
              {ver}
            </Chip>
          ))}
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
            FILTERED
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
            满足筛选条件的歌曲 {filtered.length.toLocaleString("zh-CN")} 首
          </p>
          <p className="mt-1 text-xs text-muted">
            点击歌曲封面以将歌曲添加进抽选池
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || filtered.length === 0}
            onClick={pickAllFiltered}
            className={SECTION_ACTION_CLASS}
          >
            <ListChecks className="size-3.5 text-pink" />
            一键全选
          </button>
          <button
            type="button"
            disabled={busy || filtered.length === 0}
            onClick={invertFiltered}
            className={SECTION_ACTION_CLASS}
          >
            <ListX className="size-3.5 text-pink" />
            一键反选
          </button>
          <button
            type="button"
            onClick={() => setShowPool((v) => !v)}
            className={SECTION_ACTION_CLASS}
          >
            {showPool ? (
              <ChevronUp className="size-3.5 text-muted" />
            ) : (
              <ChevronDown className="size-3.5 text-muted" />
            )}
            {showPool ? "收起列表" : "展开列表"}
          </button>
        </div>
      </div>

      {showPool && (
        <AutoHeight>
          {filtered.length === 0 ? (
            <p className="stream-in text-sm text-muted">没有符合条件的曲目。</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                {filtered.slice(0, filteredShown).map((song) => {
                  const key = songKey(song);
                  const selected = picked.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={busy}
                      title={
                        selected
                          ? `点击将「${song.title}」移出抽选池`
                          : `点击将「${song.title}」加入抽选池`
                      }
                      onClick={() => togglePick(key)}
                      className={cn(
                        "card-in relative w-full overflow-hidden rounded-lg bg-white/80 text-left shadow-card transition-[transform,box-shadow] duration-150",
                        "cursor-pointer hover:-translate-y-0.5 hover:shadow-card-hover",
                        selected ? "ring-2 ring-pink/80" : "ring-1 ring-line",
                      )}
                    >
                      <CoverArt
                        song={song}
                        className="aspect-square w-full outline-none"
                      />
                      {selected && (
                        <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-pink text-white shadow-sm">
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                      )}
                      <p className="truncate px-1.5 py-1 text-[10px] font-medium">
                        {song.title}
                      </p>
                    </button>
                  );
                })}
              </div>
              {filteredShown < filtered.length && (
                <div className="mt-3 flex justify-center">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setFilteredShown((n) => n + 40)}
                  >
                    再显示 40 首
                  </Button>
                </div>
              )}
            </>
          )}
        </AutoHeight>
      )}

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
            POOL
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
            抽选池歌曲 {pool.length.toLocaleString("zh-CN")} 首
          </p>
          <p className="mt-1 text-xs text-muted">
            点击垃圾桶按钮移出抽选池, 点击勾选框按钮临时禁用抽选歌曲
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || pool.length === 0}
            onClick={clearPool}
            className={SECTION_ACTION_CLASS}
          >
            <Trash2 className="size-3.5 text-pink" />
            一键清空
          </button>
          <button
            type="button"
            disabled={busy || pool.length === 0}
            onClick={selectAllPoolSongs}
            className={SECTION_ACTION_CLASS}
          >
            <ListChecks className="size-3.5 text-pink" />
            一键全选
          </button>
          <button
            type="button"
            disabled={busy || pool.length === 0}
            onClick={invertPoolSongSelection}
            className={SECTION_ACTION_CLASS}
          >
            <ListX className="size-3.5 text-pink" />
            一键反选
          </button>
          <button
            type="button"
            disabled={busy || pool.length === 0}
            onClick={exportConfig}
            className={SECTION_ACTION_CLASS}
          >
            <Download className="size-3.5 text-pink" />
            导出抽选池歌曲
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setImportOpen((v) => !v);
              setConfigMsg("");
            }}
            className={SECTION_ACTION_CLASS}
          >
            <Upload className="size-3.5 text-pink" />
            导入抽选池歌曲
          </button>
        </div>
      </div>

      <div
        className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ gridTemplateRows: importOpen ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <div
            className={cn(
              "mt-4 rounded-2xl bg-white/70 p-4 shadow-card backdrop-blur-md transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              importOpen
                ? "translate-y-0 opacity-100"
                : "-translate-y-3 opacity-0",
            )}
          >
            <p className="text-xs text-muted">
              粘贴导出的 JSON，或直接选择配置文件，里面的歌曲会还原到抽选池。
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                onPickConfigFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-ink shadow-card hover:shadow-card-hover disabled:opacity-50"
            >
              <FileJson className="size-3.5 text-pink" />
              选择 JSON 文件
            </button>
            <textarea
              value={importText}
              disabled={busy}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='{ "v": 1, "pool": [ { "title": "...", "image_file": "..." } ] }'
              className="mt-2 h-36 w-full resize-y rounded-xl bg-white/90 p-3 font-mono text-xs text-ink outline-none ring-1 ring-line focus:ring-pink"
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setImportOpen(false);
                  setImportText("");
                }}
              >
                取消
              </Button>
              <Button
                size="sm"
                disabled={!importText.trim()}
                onClick={importConfig}
              >
                应用配置
              </Button>
            </div>
          </div>
        </div>
      </div>
      {configMsg && (
        <p className="mt-3 inline-flex rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-pink-deep shadow-card backdrop-blur-md">
          {configMsg}
        </p>
      )}

      <AutoHeight>
        {poolView.length === 0 ? (
          <p className="stream-in text-sm text-muted">
            抽选池还是空的，先在上面点封面把歌曲加进来。
          </p>
        ) : (
          <>
            <ReflowGrid className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
              {poolView.slice(0, poolShown).map((song) => {
                const key = songKey(song);
                const exiting = exitingPool.has(key);
                const enabled = enabledPicked.has(key);
                return (
                  <div
                    key={key}
                    data-reflow-key={key}
                    className={cn(
                      "card-in relative w-full overflow-hidden rounded-lg bg-white/80 text-left shadow-card ring-2 ring-pink/80",
                      "transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.4,0,0.2,1)]",
                      exiting && "scale-95 opacity-0",
                      !enabled && !exiting && "opacity-60",
                    )}
                  >
                    <CoverArt
                      song={song}
                      className={cn(
                        "aspect-square w-full outline-none",
                        !enabled && !exiting && "grayscale",
                      )}
                    />
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={enabled}
                      disabled={busy || exiting}
                      onClick={() => togglePoolSongEnabled(key)}
                      aria-label={`${enabled ? "禁用" : "启用"}「${song.title}」抽选`}
                      title={`${enabled ? "临时禁用" : "重新启用"}「${song.title}」抽选`}
                      className={cn(
                        "absolute left-1.5 top-1.5 grid size-5 place-items-center rounded-full shadow-sm transition-colors disabled:opacity-40",
                        enabled
                          ? "bg-pink text-white"
                          : "bg-white/90 text-muted hover:bg-pink hover:text-white",
                      )}
                    >
                      {enabled && <Check className="size-3" strokeWidth={3} />}
                    </button>
                    <button
                      type="button"
                      disabled={busy || exiting}
                      title={`将「${song.title}」移出抽选池`}
                      onClick={() => togglePick(key)}
                      className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-white/90 text-muted shadow-card hover:bg-pink hover:text-white disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                    <p
                      className={cn(
                        "truncate px-1.5 py-1 text-[10px] font-medium",
                        !enabled && !exiting && "line-through",
                      )}
                    >
                      {song.title}
                    </p>
                  </div>
                );
              })}
            </ReflowGrid>
            {poolShown < poolView.length && (
              <div className="mt-3 flex justify-center">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPoolShown((n) => n + 40)}
                >
                  再显示 40 首
                </Button>
              </div>
            )}
          </>
        )}
      </AutoHeight>

      <div className="mt-8 flex flex-wrap items-center justify-end gap-2">
        <label
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-sm text-ink shadow-card",
            busy && "cursor-not-allowed opacity-60",
          )}
        >
          <input
            type="checkbox"
            checked={bigCover}
            disabled={busy}
            onChange={(e) => setBigCover(e.target.checked)}
            className="size-4 accent-pink"
          />
          放大歌曲封面
        </label>
        <label
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-sm text-ink shadow-card",
            busy && "cursor-not-allowed opacity-60",
          )}
        >
          <input
            type="checkbox"
            checked={shuffleReel}
            disabled={busy}
            onChange={(e) => setShuffleReel(e.target.checked)}
            className="size-4 accent-pink"
          />
          滚动列表乱序
        </label>
        <label
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-sm text-ink shadow-card",
            busy && "cursor-not-allowed opacity-60",
          )}
        >
          <input
            type="checkbox"
            checked={allowRepeatedDraws}
            disabled={busy}
            onChange={(e) => setAllowRepeatedDraws(e.target.checked)}
            className="size-4 accent-pink"
          />
          是否可重复抽选
        </label>
      </div>

      <section className="mt-3 rounded-[2rem] bg-deep/82 px-3 pb-5 pt-4 text-deep-fg shadow-card backdrop-blur-md sm:px-5 sm:pb-6 sm:pt-5">
        <div
          ref={viewportRef}
          className="reel-viewport relative w-full overflow-hidden rounded-2xl transition-[height] duration-300 ease-out"
          style={{ height: coverSize + REEL_TITLE_H + 12 }}
        >
          <div
            ref={trackRef}
            className="absolute top-0 left-0 flex h-full items-center will-change-transform"
            style={{ gap: ITEM_GAP }}
          >
            {reelItems}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <span className="h-8 w-0.5 bg-pink sm:h-10" />
          <span className="border-x-8 border-t-[10px] border-x-transparent border-t-pink" />
          <Button
            size="lg"
            className="mt-3"
            disabled={phase === "stopping" || drawPool.length === 0}
            onClick={onDrawClick}
          >
            <Dices className="size-4" />
            {buttonLabel}
          </Button>
          {pool.length === 0 && (
            <p className="mt-3 text-center text-sm text-deep-muted">
              抽选池是空的，先在上面把歌曲加进抽选池。
            </p>
          )}
          {pool.length > 0 && drawPool.length === 0 && (
            <p className="mt-3 text-center text-sm text-deep-muted">
              没有可抽选歌曲，请勾选至少一首歌曲。
            </p>
          )}
        </div>

        <div
          className="overflow-hidden transition-[max-height] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ maxHeight: resultOpen ? 680 : 0 }}
        >
          {shownResult && (
            <article
              className={cn(
                "mx-auto mt-5 max-w-lg rounded-2xl bg-white/12 px-5 py-6 text-center transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                resultOpen
                  ? "translate-y-0 opacity-100"
                  : "-translate-y-8 opacity-0",
              )}
            >
              <CoverArt
                key={shownResult.image_file}
                song={shownResult}
                className="mx-auto block size-40 rounded-2xl outline-none sm:size-44"
              />
              <h2 className="mt-4 font-display text-2xl font-extrabold leading-snug">
                {shownResult.title}
              </h2>
              <p className="mt-1 text-sm text-deep-muted">
                {shownResult.artist}
              </p>
              <p className="mt-2 text-xs tracking-wide text-deep-muted">
                {shownResult.category} · {shownResult.version}
              </p>
              <div className="mt-4 text-left">
                <LevelPills song={shownResult} />
              </div>
            </article>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-2xl bg-white/70 p-4 shadow-card backdrop-blur-md sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
              HISTORY
            </p>
            <h2 className="mt-1 font-display text-xl font-extrabold">
              抽选历史
              <span className="ml-2 text-sm font-medium text-muted">
                {history.length.toLocaleString("zh-CN")}
              </span>
            </h2>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted hover:bg-white/80 hover:text-ink"
            >
              <Trash2 className="size-3.5" />
              一键清空
            </button>
          )}
        </div>

        <AutoHeight>
          {history.length === 0 ? (
            <p className="stream-in text-sm text-muted">还没有抽选记录。</p>
          ) : (
            <ul className="stream-in flex overflow-x-auto pb-1">
              {history.map((item, index) => {
                const leave = leaving[item.id];
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "relative shrink-0 overflow-hidden",
                      "transition-[width,margin,opacity,transform] ease-[cubic-bezier(0.22,1,0.36,1)]",
                      leave === "out"
                        ? "mr-0 w-0 scale-95 opacity-0 duration-300"
                        : "mr-3 w-[228px] sm:w-[240px] duration-300",
                      leave === "fade" &&
                        "scale-[0.96] opacity-0 duration-[280ms]",
                    )}
                  >
                    <div className="w-[228px] rounded-2xl bg-white/85 p-3 shadow-card sm:w-[240px]">
                      <span className="absolute left-3 top-3 z-10 grid size-6 place-items-center rounded-full bg-ink/70 text-[11px] font-bold text-white">
                        {index + 1}
                      </span>
                      <button
                        type="button"
                        title="删除这条记录"
                        disabled={Boolean(leave)}
                        onClick={() => leaveHistoryItem(item.id)}
                        className="absolute right-3 top-3 z-10 grid size-7 place-items-center rounded-full bg-white/90 text-muted shadow-card hover:bg-pink hover:text-white disabled:opacity-40"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                      <CoverArt
                        song={item.song}
                        className="aspect-square w-full rounded-xl outline-none"
                      />
                      <h3 className="mt-3 truncate font-display text-sm font-extrabold">
                        {item.song.title}
                      </h3>
                      <p className="truncate text-xs text-muted">
                        {item.song.artist}
                      </p>
                      <p className="mt-1 truncate text-[11px] tracking-wide text-faint">
                        {item.song.category} · {item.song.version}
                      </p>
                      <div className="mt-3">
                        <LevelPills song={item.song} compact />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </AutoHeight>
      </section>
    </div>
  );
}

/**
 * Animates its own height to whatever its content currently measures, so a
 * section body grows or collapses instead of jumping when it swaps between an
 * empty state and a list.
 *
 * Measured rather than driven by `grid-template-rows`: the empty state and the
 * list swap in the same commit, so a content-driven collapse would have nothing
 * left to shrink. A ResizeObserver also picks up rows appearing from "再显示
 * 40 首" and cards leaving, which a dependency list would miss.
 */
function AutoHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    setHeight(el.offsetHeight);
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    // The cards' ring and drop shadow are box-shadows, so they paint outside
    // the card box and the clip box would cut them off at the grid's left and
    // bottom edges. The negative margin plus matching padding buys them room
    // while keeping the content aligned with the section heading.
    <div
      className="-mx-1 overflow-hidden transition-[height] duration-[520ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
      style={{ height }}
    >
      <div ref={inner} className="px-1 pb-3 pt-4">
        {children}
      </div>
    </div>
  );
}

/**
 * Animates the surviving cards from where they were to where the grid reflowed
 * them. A CSS grid reflow is not transitionable, so removing a card would snap
 * everything after it into place.
 *
 * Cards that stay on their row slide across. A card that wraps onto the end of
 * the previous row travels a long diagonal against the direction everything
 * else is moving, so it also scales up and takes a z-index for the duration —
 * without that lift the two directions of travel just read as a collision.
 *
 * Positions come from `offsetLeft/offsetTop` rather than
 * `getBoundingClientRect`, so they describe layout only — re-measuring a card
 * mid-flight would otherwise pick up its own transform and restart the move.
 */
function ReflowGrid({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const placed = useRef(new Map<string, { x: number; y: number }>());

  useIsomorphicLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const originX = grid.offsetLeft;
    const originY = grid.offsetTop;
    const next = new Map<string, { x: number; y: number }>();
    const moves: {
      node: HTMLElement;
      dx: number;
      dy: number;
      wrapped: boolean;
    }[] = [];

    // Read pass. Starting an animation invalidates style, so measuring and
    // animating in one loop makes every card force its own reflow.
    for (const child of grid.children) {
      const node = child as HTMLElement;
      const key = node.dataset.reflowKey;
      if (!key) continue;
      const spot = { x: node.offsetLeft - originX, y: node.offsetTop - originY };
      next.set(key, spot);
      const before = placed.current.get(key);
      if (!before) continue;
      const dx = before.x - spot.x;
      const dy = before.y - spot.y;
      // A slot change moves a card by at least a column; anything smaller is
      // the grid shifting a few pixels (a scrollbar appearing, say) and
      // animating it just makes the row twitch.
      if (Math.abs(dy) >= REFLOW_MIN_PX) {
        moves.push({ node, dx, dy, wrapped: true });
      } else if (Math.abs(dx) >= REFLOW_MIN_PX) {
        moves.push({ node, dx, dy: 0, wrapped: false });
      }
    }
    placed.current = next;

    // Write pass.
    const timing = {
      duration: REFLOW_MS,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    };
    for (const { node, dx, dy, wrapped } of moves) {
      if (!wrapped) {
        node.animate(
          [
            { transform: `translate(${dx}px, 0px)` },
            { transform: "translate(0px, 0px)" },
          ],
          timing,
        );
        continue;
      }
      node.style.zIndex = "1";
      const flight = node.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(1)` },
          {
            transform: `translate(${dx / 2}px, ${dy / 2}px) scale(${WRAP_LIFT})`,
            offset: 0.5,
          },
          { transform: "translate(0px, 0px) scale(1)" },
        ],
        timing,
      );
      flight.finished
        .then(() => {
          node.style.zIndex = "";
        })
        .catch(() => {
          node.style.zIndex = "";
        });
    }
  });

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

// Section-header actions sit straight on the rainbow background, where bare
// text buttons wash out — same white pill as the reel toggles further down.
const SECTION_ACTION_CLASS =
  "inline-flex h-9 items-center gap-1.5 rounded-full bg-white/70 px-3.5 text-sm font-medium text-ink shadow-card backdrop-blur-md hover:shadow-card-hover disabled:opacity-50";

function FilterLabel({ children }: { children: string }) {
  return (
    <p className="mt-5 text-xs font-medium tracking-wide text-muted">{children}</p>
  );
}

function Chip({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "h-8 shrink-0 rounded-full px-3 text-xs font-medium transition-colors disabled:opacity-50",
        active
          ? "bg-pink text-white"
          : "bg-white/80 text-muted shadow-card hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
