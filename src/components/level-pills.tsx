import { DIFFS, dxLevel, stdLevel, type Song } from "@/data/songs";
import { cn } from "@/lib/utils";

const DIFF_CLASS: Record<string, string> = {
  bas: "bg-diff-bas text-white",
  adv: "bg-diff-adv text-ink",
  exp: "bg-diff-exp text-white",
  mas: "bg-diff-mas text-white",
  remas: "bg-diff-rem text-ink",
};

export function LevelPills({
  song,
  compact = false,
}: {
  song: Song;
  compact?: boolean;
}) {
  const dx = DIFFS.map((d) => ({ ...d, lv: dxLevel(song, d.key) })).filter(
    (d) => d.lv,
  );
  const std = DIFFS.map((d) => ({ ...d, lv: stdLevel(song, d.key) })).filter(
    (d) => d.lv,
  );

  return (
    <div className={cn("flex flex-col gap-1.5", compact && "gap-1")}>
      {dx.length > 0 && (
        <Row label="DX" items={dx} compact={compact} />
      )}
      {std.length > 0 && (
        <Row label="标准" items={std} compact={compact} />
      )}
    </div>
  );
}

function Row({
  label,
  items,
  compact,
}: {
  label: string;
  items: { key: string; label: string; lv?: string }[];
  compact: boolean;
}) {
  return (
    <div className="flex flex-nowrap items-center gap-1">
      <span
        className={cn(
          "w-8 shrink-0 font-display text-[10px] font-bold tracking-wide text-muted",
          compact && "w-6 text-[9px]",
        )}
      >
        {label}
      </span>
      {items.map((d) => (
        <span
          key={d.key}
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold tabular-nums",
            compact
              ? "h-5 min-w-6 px-1 text-[10px]"
              : "h-6 min-w-8 px-1.5 text-[11px]",
            DIFF_CLASS[d.key],
          )}
        >
          {d.lv}
        </span>
      ))}
    </div>
  );
}
