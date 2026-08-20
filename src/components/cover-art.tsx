import { useEffect, useRef, useState } from "react";
import { jacketColors, type Song } from "@/data/songs";
import { cn } from "@/lib/utils";

export function CoverArt({
  song,
  className,
  lite: _lite = false,
  eager = false,
}: {
  song: Song;
  className?: string;
  lite?: boolean;
  eager?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const src = song.image_file ? `/covers/${song.image_file}` : "";
  const [inView, setInView] = useState(eager);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    setInView(eager);
  }, [src, eager]);

  useEffect(() => {
    if (inView || !src) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "240px 120px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, src]);

  if (!src || failed) {
    return <JacketFallback song={song} className={className} />;
  }

  return (
    <div ref={ref} className={cn("relative overflow-hidden", className)}>
      <JacketFallback song={song} className="absolute inset-0 size-full" />
      {inView && (
        <img
          src={src}
          alt=""
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-500 ease-out",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}

export function JacketFallback({
  song,
  className,
}: {
  song: Song;
  className?: string;
}) {
  const [a, b] = jacketColors(song.title);
  return (
    <div
      className={cn(
        "relative !grid place-items-center overflow-hidden text-white",
        className,
      )}
      style={{ background: `linear-gradient(145deg, ${a}, ${b})` }}
    >
      <span className="pointer-events-none absolute inset-[12%] rounded-full border border-white/30" />
      <span className="pointer-events-none absolute inset-[28%] rounded-full border border-white/20" />
      <span className="relative font-display text-3xl font-extrabold drop-shadow-sm">
        {song.title.slice(0, 1)}
      </span>
    </div>
  );
}
