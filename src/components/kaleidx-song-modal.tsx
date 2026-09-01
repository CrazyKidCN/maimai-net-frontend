import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { KaleidJacket } from "@/components/kaleidx-jacket";
import { DIFF_FULL, type GuideSong } from "@/lib/kaleidxscope";
import { cn } from "@/lib/utils";

const TAG: Record<string, string> = {
  bas: "bas",
  adv: "adv",
  exp: "exp",
  mas: "mas",
  remas: "rem",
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
        <Dialog.Overlay className="kaleid-modal-overlay" />
        <Dialog.Content className="kaleid-modal-card">
          <Dialog.Close asChild>
            <button type="button" className="modal-x" aria-label="关闭">
              <X className="mx-auto size-4" />
            </button>
          </Dialog.Close>

          {song && (
            <>
              <KaleidJacket song={song} eager className="modal-jk" />
              <Dialog.Title className="modal-title">{song.title}</Dialog.Title>
              <Dialog.Description className="modal-artist">
                {song.artist || "—"}
              </Dialog.Description>

              {present.length > 0 ? (
                <div className="modal-diffs">
                  {present.map((d) => (
                    <span key={d.key} className={cn("diff-tag", TAG[d.key])}>
                      {d.label} {song.levels[d.key]}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="modal-artist mt-4">谱面数据暂缺，未编造定数。</p>
              )}

              <dl className="modal-meta">
                {song.category ? (
                  <div className="modal-meta-row">
                    <dt>分类</dt>
                    <dd>{song.category}</dd>
                  </div>
                ) : null}
                {song.version ? (
                  <div className="modal-meta-row">
                    <dt>版本</dt>
                    <dd>{song.version}</dd>
                  </div>
                ) : null}
              </dl>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
