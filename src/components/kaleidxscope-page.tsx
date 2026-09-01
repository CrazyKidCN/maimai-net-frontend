import { useMemo, useState, type ReactNode } from "react";
import { KaleidJacket } from "@/components/kaleidx-jacket";
import { KaleidSongModal } from "@/components/kaleidx-song-modal";
import { StreamIn } from "@/components/stream-in";
import {
  DOORS,
  LIFE_STEPS,
  RULES,
  doorSong,
  keySongsOf,
  type DoorDef,
  type DoorId,
} from "@/data/kaleidxscope";
import { masLabel, type GuideSong } from "@/lib/kaleidxscope";
import { cn } from "@/lib/utils";

export function KaleidxscopePage() {
  const [doorId, setDoorId] = useState<DoorId>("blue");
  const [active, setActive] = useState<GuideSong | null>(null);
  const door = DOORS.find((d) => d.id === doorId) ?? DOORS[0];
  const featured = useMemo(() => doorSong(door), [door]);
  const keys = useMemo(() => keySongsOf(door), [door]);

  const selectDoor = (id: DoorId) => {
    setDoorId(id);
    document.getElementById("kaleid-featured")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
      <StreamIn>
        <p className="font-display text-xs font-bold tracking-[0.22em] text-pink">
          KALEIDXSCOPE
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          万花筒攻略
        </h1>
      </StreamIn>

      <section className="mt-5 flex flex-wrap gap-2">
        {RULES.map((rule) => (
          <p
            key={rule}
            className="w-fit max-w-full rounded-full bg-white/70 px-3 py-1.5 text-xs leading-relaxed text-ink shadow-card backdrop-blur-md sm:text-sm"
          >
            {rule}
          </p>
        ))}
      </section>

      <section className="mt-4">
        <div className="flex flex-wrap gap-2">
          {LIFE_STEPS.map((step) => (
            <div
              key={step.day}
              className="inline-flex w-fit flex-wrap items-center gap-x-2 gap-y-1 rounded-full bg-white/70 px-3 py-1.5 text-xs shadow-card backdrop-blur-md"
            >
              <span className="font-display font-bold text-ink">
                第{step.day}天
              </span>
              <span className="tabular-nums text-pink-deep">
                LIFE {step.life}
              </span>
              <span className="text-muted">{step.cap}</span>
            </div>
          ))}
        </div>
      </section>

      <nav
        aria-label="选择门"
        className="mt-5 grid grid-cols-3 gap-2 min-[901px]:grid-cols-6"
      >
        {DOORS.map((d) => {
          const on = d.id === door.id;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => selectDoor(d.id)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-bold shadow-card backdrop-blur-md transition-[transform,box-shadow,background-color] duration-150 sm:gap-2 sm:px-3 sm:text-sm",
                on
                  ? "bg-white text-ink"
                  : "bg-white/60 text-muted hover:bg-white/80 hover:text-ink",
              )}
              style={
                on
                  ? {
                      boxShadow: `0 0 0 2px ${d.accent}, 0 10px 28px -16px color-mix(in oklab, ${d.accent} 50%, transparent)`,
                    }
                  : undefined
              }
              aria-pressed={on}
            >
              <img
                src={d.emblem}
                alt=""
                className="size-7 shrink-0 rounded-full object-cover outline-none sm:size-8"
              />
              {d.pill}
            </button>
          );
        })}
      </nav>

      <Featured door={door} song={featured} keys={keys} onOpen={setActive} />

      <section className="mt-12">
        <p className="font-display text-xs font-bold tracking-[0.22em] text-pink">
          DOOR SONGS
        </p>
        <h2 className="mt-2 font-display text-2xl font-extrabold">门曲一览</h2>
        <div className="mt-5 grid grid-cols-1 gap-3 min-[901px]:grid-cols-3">
          {DOORS.map((d) => (
            <DoorCard
              key={d.id}
              door={d}
              active={d.id === door.id}
              onSelect={() => selectDoor(d.id)}
              onOpenSong={setActive}
            />
          ))}
        </div>
      </section>

      <KaleidSongModal song={active} onClose={() => setActive(null)} />
    </main>
  );
}

function Featured({
  door,
  song,
  keys,
  onOpen,
}: {
  door: DoorDef;
  song: GuideSong;
  keys: GuideSong[];
  onOpen: (song: GuideSong) => void;
}) {
  const mas = masLabel(song.levels);
  return (
    <section
      id="kaleid-featured"
      className="mt-6 grid scroll-mt-24 gap-3 min-[901px]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.2fr)]"
    >
      <div className="flex flex-col gap-3">
        <div
          className="overflow-hidden rounded-2xl bg-white/70 p-4 shadow-card backdrop-blur-md sm:p-5"
          style={{
            background: `linear-gradient(180deg, ${door.wash}, color-mix(in oklab, white 78%, transparent))`,
          }}
        >
          <p className="text-center font-display text-lg font-extrabold">
            {door.title}
          </p>
          <img
            src={door.gate}
            alt=""
            className="mx-auto mt-3 w-full max-w-[420px] object-contain outline-none"
          />
          <p className="mt-3 text-center font-display text-[11px] font-bold tracking-[0.28em] text-muted">
            jp · cn
          </p>
        </div>

        <div className="rounded-2xl bg-white/70 p-4 shadow-card backdrop-blur-md sm:p-5">
          <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
            门曲
          </p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpen(song)}
              className="size-[72px] shrink-0 overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              <KaleidJacket song={song} eager className="size-full" />
            </button>
            <div className="min-w-0">
              <p className="font-sans text-base font-bold leading-snug">
                {song.title}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted">
                {song.artist}
              </p>
              {mas ? <MasPill className="mt-2">{mas}</MasPill> : null}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white/70 p-4 shadow-card backdrop-blur-md sm:p-6">
        <Fact label="发现门的条件" body={door.discover} />
        <Fact label="获取钥匙的条件" body={door.key}>
          <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-6 md:grid-cols-7">
            {keys.map((s) => (
              <button
                key={`${s.id}-${s.title}`}
                type="button"
                title={s.title}
                onClick={() => onOpen(s)}
                className="aspect-square overflow-hidden rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
              >
                <KaleidJacket song={s} className="size-full" />
              </button>
            ))}
          </div>
        </Fact>
        <Fact label="第1曲" body={door.track1} />
        <Fact label="第2曲" body={door.track2} />
        <Fact label="第3曲" body={`门曲固定 · ${song.title}`} />
        <Fact label="通关奖励" body={door.reward} last />
      </div>
    </section>
  );
}

function Fact({
  label,
  body,
  last = false,
  children,
}: {
  label: string;
  body: string;
  last?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={cn(!last && "mb-4 border-b border-line/70 pb-4")}>
      <p className="font-display text-xs font-bold tracking-[0.16em] text-pink">
        {label}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-ink">{body}</p>
      {children}
    </div>
  );
}

function DoorCard({
  door,
  active,
  onSelect,
  onOpenSong,
}: {
  door: DoorDef;
  active: boolean;
  onSelect: () => void;
  onOpenSong: (song: GuideSong) => void;
}) {
  const song = doorSong(door);
  const mas = masLabel(song.levels);

  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl bg-white/70 shadow-card backdrop-blur-md transition-[box-shadow,transform] duration-150",
        active && "shadow-card-hover",
      )}
      style={
        active
          ? {
              boxShadow: `0 0 0 2px ${door.accent}, 0 14px 32px -14px color-mix(in oklab, ${door.accent} 40%, transparent)`,
            }
          : undefined
      }
    >
      <button
        type="button"
        onClick={onSelect}
        className="w-full px-4 pt-4 text-left max-[900px]:px-3 min-[901px]:text-center"
      >
        <p className="font-display text-lg font-extrabold">{door.title}</p>
        <p className="mt-0.5 text-xs text-muted">{door.area}</p>
      </button>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-3 pb-4 pt-2 min-[901px]:grid-cols-1 min-[901px]:px-5">
        <button type="button" onClick={onSelect} className="min-w-0">
          <img
            src={door.gate}
            alt=""
            className="mx-auto w-full object-contain outline-none"
          />
        </button>
        <div className="flex min-w-0 items-center gap-2.5 min-[901px]:pt-1">
          <button
            type="button"
            onClick={() => onOpenSong(song)}
            className="size-14 shrink-0 overflow-hidden rounded-md bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink min-[901px]:size-16"
          >
            <KaleidJacket song={song} className="size-full" />
          </button>
          <div className="min-w-0">
            <p className="truncate font-sans text-sm font-bold">{song.title}</p>
            <p className="truncate text-xs text-muted">{song.artist}</p>
            {mas ? <MasPill className="mt-1.5">{mas}</MasPill> : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function MasPill({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit rounded-full bg-diff-mas px-2 py-0.5 font-display text-[10px] font-bold tracking-wide text-white",
        className,
      )}
    >
      {children}
    </span>
  );
}
