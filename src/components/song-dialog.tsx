import * as Dialog from "@radix-ui/react-dialog";
import { ExternalLink, X } from "lucide-react";
import { CoverArt } from "@/components/cover-art";
import { LevelPills } from "@/components/level-pills";
import { Button } from "@/components/ui/button";
import { COVER_URL, type Song } from "@/data/songs";

export function SongDialog({
  song,
  onClose,
}: {
  song: Song | null;
  onClose: () => void;
}) {
  return (
    <Dialog.Root open={Boolean(song)} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-deep/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed inset-x-3 top-[8%] z-50 mx-auto max-h-[84dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white/90 p-4 shadow-card outline-none backdrop-blur-md sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="font-display text-lg font-bold leading-snug text-ink">
              {song?.title ?? "曲目"}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="关闭" className="size-10 shrink-0">
                <X className="size-5" />
              </Button>
            </Dialog.Close>
          </div>
          {song && (
            <div className="mt-4 grid gap-5 sm:grid-cols-[160px_1fr]">
              <CoverArt
                song={song}
                eager
                className="aspect-square w-full rounded-lg"
              />
              <div className="space-y-3">
                <Dialog.Description className="text-sm text-muted">
                  {song.artist}
                </Dialog.Description>
                <div className="flex flex-wrap gap-1.5">
                  <Chip>{song.category}</Chip>
                  <Chip>{song.version}</Chip>
                </div>
                <LevelPills song={song} />
                <a
                  href={COVER_URL(song.image_file)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-1.5 text-sm font-medium text-pink-deep"
                >
                  查看封面
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Chip({ children }: { children: string }) {
  return (
    <span className="rounded-full bg-bg-warm px-2.5 py-1 text-xs font-medium text-ink">
      {children}
    </span>
  );
}
