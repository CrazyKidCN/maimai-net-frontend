import { useEffect, useState } from "react";
import { JacketFallback } from "@/components/cover-art";
import type { GuideSong } from "@/lib/kaleidxscope";
import { LXNS_JACKET } from "@/lib/kaleidxscope";
import { cn } from "@/lib/utils";

export function KaleidJacket({
  song,
  className,
  eager = false,
}: {
  song: GuideSong;
  className?: string;
  eager?: boolean;
}) {
  const remote = song.id ? LXNS_JACKET(song.id) : "";
  const local = song.imageFile ? `/covers/${song.imageFile}` : "";
  const [src, setSrc] = useState(remote || local);
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setSrc(remote || local);
    setFailed(!(remote || local));
  }, [remote, local]);

  const placeholder = {
    title: song.title || "?",
    artist: song.artist,
    category: song.category,
    image_file: song.imageFile ?? "",
    version: song.version,
  };

  if (failed || !src) {
    return <JacketFallback song={placeholder} className={className} />;
  }

  return (
    <div className={cn("relative overflow-hidden bg-transparent", className)}>
      <img
        src={src}
        alt=""
        decoding="async"
        loading={eager ? "eager" : "lazy"}
        onError={() => {
          if (src === remote && local) {
            setSrc(local);
            return;
          }
          setFailed(true);
        }}
        className="absolute inset-0 size-full object-cover"
      />
    </div>
  );
}
