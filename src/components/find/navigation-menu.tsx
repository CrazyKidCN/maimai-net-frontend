import { Route } from "lucide-react";
import { buildMapNavigationLinks } from "@/lib/locations/navigation";
import type { EnrichedLocation } from "@/lib/locations/model";

type NavigationMenuProps = {
  store: EnrichedLocation & { longitude: number; latitude: number };
};

export function NavigationMenu({ store }: NavigationMenuProps) {
  const links = buildMapNavigationLinks(
    store,
    import.meta.env.VITE_TENCENT_MAP_KEY,
  );

  return (
    <details className="group mt-3 border-t border-line/70 pt-3">
      <summary className="inline-flex list-none items-center gap-1.5 rounded-full bg-bg-warm px-3 py-1.5 text-xs font-bold text-pink-deep transition hover:bg-pink/20 [&::-webkit-details-marker]:hidden">
        <Route className="size-3.5" />
        去导航
      </summary>
      <p className="mt-2 min-w-0 max-w-full text-xs font-bold leading-snug break-words text-pink-deep">
        * 坐标由高德地图根据华立维护的文字地址自动生成, 仅供参考,
        请在出发前仔细校验真实位置。
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2" aria-label="选择地图应用">
        <MapLink
          href={links.amap}
          label="高德地图"
          logoSrc="/map-logos/amap.png"
        />
        <MapLink
          href={links.baidu}
          label="百度地图"
          logoSrc="/map-logos/baidu-map.png"
          external={false}
        />
        {links.tencent ? (
          <MapLink
            href={links.tencent}
            label="腾讯地图"
            logoSrc="/map-logos/tencent-map.png"
          />
        ) : (
          <span
            className="rounded-xl bg-white/45 px-2 py-2 text-center text-[11px] text-faint"
            title="配置 VITE_TENCENT_MAP_KEY 后启用"
          >
            <ProviderLogo src="/map-logos/tencent-map.png" />
            腾讯地图
            <span className="block">待配置</span>
          </span>
        )}
      </div>
    </details>
  );
}

function MapLink({
  href,
  label,
  logoSrc,
  external = true,
}: {
  href: string;
  label: string;
  logoSrc: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="rounded-xl bg-white/80 px-2 py-2 text-center text-[11px] font-medium text-ink transition hover:bg-white hover:text-pink-deep"
    >
      <ProviderLogo src={logoSrc} />
      {label}
    </a>
  );
}

function ProviderLogo({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      className="mx-auto mb-1 size-8 object-contain"
      width={32}
      height={32}
    />
  );
}
