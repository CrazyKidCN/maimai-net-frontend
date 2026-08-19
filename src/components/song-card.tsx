import { CoverArt } from "@/components/cover-art";
import { LevelPills } from "@/components/level-pills";
import type { Song } from "@/data/songs";
import { cn } from "@/lib/utils";

export function SongCard({
  song,
  onOpen,
}: {
  song: Song;
  onOpen: (song: Song) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(song)}
      className={cn(
        "group flex size-full flex-col overflow-hidden rounded-xl bg-white/75 text-left shadow-card backdrop-blur-md",
        "transition-[transform,box-shadow] duration-200 ease-out",
        "hover:-translate-y-0.5 hover:shadow-card-hover",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink",
      )}
    >
      <div className="relative aspect-square overflow-hidden bg-bg-warm">
        <CoverArt
          key={song.image_file}
          song={song}
          className="size-full transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />
        <span className="absolute left-2 top-2 rounded-full bg-deep/75 px-2 py-0.5 font-display text-[10px] font-bold tracking-wide text-deep-fg backdrop-blur-sm">
          {song.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-h-10">
          <h3 className="line-clamp-2 font-display text-sm font-bold leading-snug text-ink">
            {song.title}
          </h3>
          <p className="mt-0.5 line-clamp-1 text-xs text-muted">{song.artist}</p>
        </div>
        <LevelPills song={song} compact />
        <p className="mt-auto pt-1 text-[10px] tracking-wide text-faint">
          {song.version}
        </p>
      </div>
    </button>
  );
}
