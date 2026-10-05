import { useMemo, useState, type ReactNode } from "react";
import { KaleidDiffPills } from "@/components/kaleidx-diff-pills";
import { KaleidJacket } from "@/components/kaleidx-jacket";
import { KaleidSongModal } from "@/components/kaleidx-song-modal";
import { StreamIn } from "@/components/stream-in";
import {
  DOORS,
  LIFE_STEPS,
  RULES,
  doorSong,
  keySongsOf,
  trackSongsOf,
  type DoorDef,
  type DoorId,
} from "@/data/kaleidxscope";
import { type GuideSong } from "@/lib/kaleidxscope";
import { cn } from "@/lib/utils";

export function KaleidxscopePage() {
  const [doorId, setDoorId] = useState<DoorId>("blue");
  const [active, setActive] = useState<GuideSong | null>(null);
  const door = DOORS.find((d) => d.id === doorId) ?? DOORS[0];
  const featured = useMemo(() => doorSong(door), [door]);
  const keys = useMemo(() => keySongsOf(door), [door]);
  const tracks = useMemo(() => trackSongsOf(door), [door]);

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
              className={cn("door-pill", on && "is-on", d.timing && "has-when")}
              aria-pressed={on}
            >
              <img src={d.emblem} alt="" className="swatch" width={32} height={32} />
              <span className="pill-copy">
                <span className="pill-name">{d.pill}</span>
                {d.timing ? <span className="pill-when">{d.timing}</span> : null}
              </span>
            </button>
          );
        })}
      </nav>

      <Featured
        door={door}
        song={featured}
        keys={keys}
        tracks={tracks}
        onOpen={setActive}
      />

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
  tracks,
  onOpen,
}: {
  door: DoorDef;
  song: GuideSong;
  keys: GuideSong[];
  tracks: GuideSong[];
  onOpen: (song: GuideSong) => void;
}) {
  const keysUnderTrack1 = Boolean(door.keySongsUnderTrack1);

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
            {door.timing ? (
              <span className="feat-when">{door.timing}</span>
            ) : null}
          </p>
        </div>
        <div className="feat-pane">
          <p className="lbl">{door.songLabel ?? "门曲"}</p>
          <button
            type="button"
            onClick={() => onOpen(song)}
            className="mt-3 w-full border-0 bg-transparent p-0"
          >
            <KaleidJacket song={song} eager className="jacket-lg" />
          </button>
          <p className="feat-title">{song.title}</p>
          <p className="feat-artist">{song.artist}</p>
          <KaleidDiffPills song={song} />
          {door.featuredNote ? (
            <p className="feat-note feat-song-note">{door.featuredNote}</p>
          ) : null}
        </div>
      </div>

      <div className="feat-right">
        <Fact label="发现门的条件" body={door.discover} />
        <Fact label="获取钥匙的条件" body={door.key}>
          {!keysUnderTrack1 && (door.keyNote || door.keyIcon) ? (
            <div className="key-extra">
              {door.keyIcon ? (
                <img
                  src={door.keyIcon}
                  alt=""
                  className="key-icon"
                  width={56}
                  height={56}
                />
              ) : null}
              {door.keyNote ? <p className="feat-note">{door.keyNote}</p> : null}
            </div>
          ) : null}
          {!keysUnderTrack1 && keys.length > 0 ? (
            <JacketGrid songs={keys} onOpen={onOpen} />
          ) : null}
        </Fact>
        <TrackFacts
          door={door}
          song={song}
          tracks={tracks}
          track1Pool={keysUnderTrack1 ? keys : []}
          onOpen={onOpen}
        />
        {door.extraFacts?.map((fact) => (
          <Fact key={fact.label} label={fact.label} body={fact.body} />
        ))}
        <Fact label="通关奖励" body={door.reward} />
      </div>
    </section>
  );
}

function TrackFacts({
  door,
  song,
  tracks,
  track1Pool,
  onOpen,
}: {
  door: DoorDef;
  song: GuideSong;
  tracks: GuideSong[];
  track1Pool: GuideSong[];
  onOpen: (song: GuideSong) => void;
}) {
  const trackCount = door.trackCount ?? 3;

  return (
    <>
      <Fact label="第1曲" body={door.track1}>
        {track1Pool.length > 0 ? (
          <JacketGrid songs={track1Pool} onOpen={onOpen} />
        ) : tracks[0] ? (
          <TrackJacket song={tracks[0]} onOpen={onOpen} />
        ) : null}
      </Fact>
      {trackCount >= 2 && door.track2 ? (
        <Fact label="第2曲" body={door.track2}>
          {tracks[1] ? (
            <TrackJacket song={tracks[1]} onOpen={onOpen} />
          ) : null}
        </Fact>
      ) : null}
      {trackCount >= 3 ? (
        <Fact
          label="第3曲"
          body={door.track3 ?? `门曲固定 · ${song.title}`}
        >
          {tracks[2] ? (
            <TrackJacket song={tracks[2]} onOpen={onOpen} />
          ) : null}
        </Fact>
      ) : null}
    </>
  );
}

function JacketGrid({
  songs,
  onOpen,
}: {
  songs: GuideSong[];
  onOpen: (song: GuideSong) => void;
}) {
  if (songs.length === 0) return null;
  return (
    <div className="jk-grid">
      {songs.map((s) => (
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
  );
}

function TrackJacket({
  song,
  onOpen,
}: {
  song: GuideSong;
  onOpen: (song: GuideSong) => void;
}) {
  return (
    <button
      type="button"
      title={song.title}
      onClick={() => onOpen(song)}
      className="jk jk-track"
    >
      <KaleidJacket song={song} className="size-full" />
    </button>
  );
}

function hasFactChildren(node: ReactNode): boolean {
  if (node == null || node === false || node === true) return false;
  if (Array.isArray(node)) return node.some(hasFactChildren);
  return true;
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
      {hasFactChildren(children) ? <div className="mt-3">{children}</div> : null}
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
      <div className="dbody">
        <div className="d-songrow">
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
              {door.timing ? ` ・ ${door.timing}` : ""}
            </p>
          </div>
        </div>
        <KaleidDiffPills song={song} />
      </div>
    </article>
  );
}
