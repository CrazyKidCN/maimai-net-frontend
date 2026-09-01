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
    <main className="kaleid-page page">
      <StreamIn>
        <p className="eyebrow">
          <span className="k">KALEIDXSCOPE</span>
        </p>
        <h1 className="page-title">万花筒攻略</h1>
      </StreamIn>

      <section className="rules">
        {RULES.map((rule, i) => (
          <p key={rule} className="rule">
            <span className={`rule-dot d${i}`} />
            {rule}
          </p>
        ))}
      </section>

      <section className="life">
        <p className="life-head">国服 LIFE / 指定难度</p>
        <div className="life-row">
          {LIFE_STEPS.map((step) => (
            <div key={step.day} className="life-cell">
              <p className="life-day">第{step.day}天</p>
              <p className="life-val">LIFE {step.life}</p>
              <span className={cn("diff-tag", step.tag)}>{step.cap}</span>
            </div>
          ))}
        </div>
      </section>

      <nav className="switcher" aria-label="选择门">
        {DOORS.map((d) => {
          const on = d.id === door.id;
          return (
            <button
              key={d.id}
              type="button"
              data-door={d.id}
              onClick={() => selectDoor(d.id)}
              className={cn("door-pill", on && "is-on")}
              aria-pressed={on}
            >
              <img src={d.emblem} alt="" className="swatch" width={32} height={32} />
              {d.pill}
            </button>
          );
        })}
      </nav>

      <Featured door={door} song={featured} keys={keys} onOpen={setActive} />

      <section className="doors-sec">
        <p className="lbl">DOOR SONGS</p>
        <h2>门曲一览</h2>
        <div className="doors">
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
      className="featured"
      data-door={door.id}
    >
      <div className="feat-left">
        <div className="feat-pane">
          <p className="lbl feat-door-lbl">{door.pill}</p>
          <img src={door.gate} alt="" className="feat-gate" />
          <p className="feat-kicker">
            {door.title} ・ {door.area}
          </p>
        </div>
        <div className="feat-pane">
          <p className="lbl">门曲</p>
          <button
            type="button"
            onClick={() => onOpen(song)}
            className="mt-3 w-full border-0 bg-transparent p-0"
          >
            <KaleidJacket song={song} eager className="jacket-lg" />
          </button>
          <p className="feat-title">{song.title}</p>
          <p className="feat-artist">{song.artist}</p>
          {mas ? <span className="mas-pill">MASTER</span> : null}
        </div>
      </div>

      <div className="feat-right">
        <Fact label="发现门的条件" body={door.discover} />
        <Fact label="获取钥匙的条件" body={door.key}>
          <div className="jk-grid">
            {keys.map((s) => (
              <button
                key={`${s.id}-${s.title}`}
                type="button"
                title={s.title}
                onClick={() => onOpen(s)}
                className="jk"
              >
                <KaleidJacket song={s} className="size-full" />
              </button>
            ))}
          </div>
        </Fact>
        <Fact label="第1曲" body={door.track1} />
        <Fact label="第2曲" body={door.track2} />
        <Fact label="第3曲" body={`门曲固定 · ${song.title}`} />
        <Fact label="通关奖励" body={door.reward} />
      </div>
    </section>
  );
}

function Fact({
  label,
  body,
  children,
}: {
  label: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="feat-block">
      <p className="lbl">{label}</p>
      <p className="feat-body">{body}</p>
      {children ? <div className="mt-3">{children}</div> : null}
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

  return (
    <article
      className={cn("dcard", active && "is-on")}
      data-door={door.id}
    >
      <button type="button" onClick={onSelect} className="dhead">
        <p className="d-jp">{door.title}</p>
        <p className="d-cn">{door.area}</p>
      </button>
      <button type="button" onClick={onSelect} className="dgate-wrap">
        <img src={door.gate} alt="" className="dgate" />
      </button>
      <div className="dbody">
        <button
          type="button"
          onClick={() => onOpenSong(song)}
          className="jk"
        >
          <KaleidJacket song={song} className="size-full" />
        </button>
        <div>
          <p className="d-song">{song.title}</p>
          <p className="d-meta">
            {door.openShort} ・ {door.keyShort}
          </p>
        </div>
      </div>
    </article>
  );
}
