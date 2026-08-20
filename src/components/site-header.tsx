import { Link } from "@tanstack/react-router";
import { Dices } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/50 bg-white/45 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <BrandMark />
          <span className="hidden truncate font-display text-sm font-bold leading-tight tracking-tight text-ink min-[480px]:inline">
            maimai-net.cn
          </span>
        </Link>

        <nav className="ml-1 flex items-center gap-0.5 sm:ml-2 sm:gap-1">
          <NavLink to="/">主页</NavLink>
          <NavLink to="/find">附近mai</NavLink>
          <NavLink to="/database">歌曲数据库</NavLink>
        </nav>

        <div className="ml-auto flex shrink-0 items-center">
          <Button asChild size="sm" variant="primary" className="px-3">
            <Link to="/random">
              <Dices className="size-4" />
              <span className="hidden sm:inline">随机抽歌</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function NavLink({
  to,
  children,
}: {
  to: "/" | "/find" | "/database";
  children: string;
}) {
  return (
    <Link
      to={to}
      className="rounded-full px-2.5 py-2 text-xs font-medium text-muted transition-colors hover:bg-white/60 hover:text-ink sm:px-3 sm:text-sm [&.active]:text-ink"
      activeProps={{ className: "active bg-white/70 text-ink" }}
      activeOptions={to === "/" ? { exact: true } : undefined}
    >
      {children}
    </Link>
  );
}

export function BrandMark({ className = "size-9" }: { className?: string }) {
  return (
    <img
      src="/dila-bear.png"
      alt=""
      className={`shrink-0 rounded-full object-contain outline-none ${className}`}
    />
  );
}
