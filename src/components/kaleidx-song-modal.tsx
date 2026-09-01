import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { KaleidJacket } from "@/components/kaleidx-jacket";
import { Button } from "@/components/ui/button";
import { DIFF_FULL, type GuideSong } from "@/lib/kaleidxscope";
import { cn } from "@/lib/utils";

const DIFF_CLASS: Record<string, string> = {
  bas: "bg-diff-bas text-white",
  adv: "bg-diff-adv text-ink",
  exp: "bg-diff-exp text-white",
  mas: "bg-diff-mas text-white",
  remas: "bg-diff-rem text-ink",
};

export function KaleidSongModal({
  song,
  onClose,
}: {
  song: GuideSong | null;
  onClose: () => void;
}) {
  const present = song ? DIFF_FULL.filter((d) => song.levels[d.key]) : [];

  return (
    <Dialog.Root open={Boolean(song)} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-deep/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed inset-x-3 top-[8%] z-50 mx-auto w-full max-w-md overflow-hidden rounded-2xl bg-white/92 p-4 shadow-card outline-none backdrop-blur-md sm:p-5">
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="关闭"
              className="absolute right-2 top-2 z-10 size-10"
            >
              <X className="size-5" />
            </Button>
          </Dialog.Close>

          {song && (
            <div className="flex flex-col items-center text-center">
              <KaleidJacket
                song={song}
                eager
                className="aspect-square w-[46%] max-w-[200px] rounded-lg"
              />
              <Dialog.Title className="mt-4 max-w-full font-sans text-xl font-extrabold leading-snug text-ink">
                {song.title}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">
                {song.artist || "—"}
              </Dialog.Description>

              {present.length > 0 ? (
                <ul className="mt-4 flex w-full flex-col gap-1.5">
                  {present.map((d) => (
                    <li
                      key={d.key}
                      className="flex items-center justify-between gap-3 rounded-full bg-white/70 px-3 py-1.5 text-left shadow-[0_0_0_1px_color-mix(in_oklab,white_70%,transparent)]"
                    >
                      <span className="font-display text-[11px] font-bold tracking-wide text-muted">
                        {d.label}
                      </span>
                      <span
                        className={cn(
                          "inline-flex min-w-10 items-center justify-center rounded-full px-2 py-0.5 font-display text-xs font-bold tabular-nums",
                          DIFF_CLASS[d.key],
                        )}
                      >
                        {song.levels[d.key]}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-xs text-muted">
                  谱面数据暂缺，未编造定数。
                </p>
              )}

              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {song.category ? <Chip>{song.category}</Chip> : null}
                {song.version ? <Chip>{song.version}</Chip> : null}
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
