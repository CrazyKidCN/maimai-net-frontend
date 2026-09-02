import { useEffect, useState } from "react";
import { JacketFallback } from "@/components/cover-art";
import { guideJacketSrc, type GuideSong } from "@/lib/kaleidxscope";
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
  const src = guideJacketSrc(song);
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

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
        onError={() => setFailed(true)}
        className="absolute inset-0 size-full object-cover"
      />
    </div>
  );
}
