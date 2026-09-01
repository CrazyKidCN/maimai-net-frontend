import { DIFF_FULL, type GuideSong } from "@/lib/kaleidxscope";
import { cn } from "@/lib/utils";

const TAG: Record<string, string> = {
  bas: "bas",
  adv: "adv",
  exp: "exp",
  mas: "mas",
  remas: "rem",
};

export function KaleidDiffPills({
  song,
  className,
}: {
  song: GuideSong;
  className?: string;
}) {
  const present = DIFF_FULL.filter((d) => song.levels[d.key]);
  if (present.length === 0) return null;

  return (
    <div className={cn("diff-pills", className)}>
      {present.map((d) => (
        <span key={d.key} className={cn("diff-tag", TAG[d.key])}>
          {d.label} {song.levels[d.key]}
        </span>
      ))}
    </div>
  );
}
