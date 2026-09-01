import { Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/site-header";
import { SITE_PAGES, SITE_TOOLS } from "@/lib/site-nav";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-white/50 bg-white/55 text-ink backdrop-blur-md">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-[1.2fr_1fr_1fr] sm:px-6">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="font-display text-lg font-bold">
              maimai-net.cn
            </span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            舞萌DX国服非官方粉丝站，内容建设中...
          </p>
        </div>
        <div>
          <p className="font-display text-sm font-bold">页面</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {SITE_PAGES.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-ink">
                  {item.label}
                </Link>
              </li>
            ))}
            {SITE_TOOLS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-ink">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-display text-sm font-bold">关于</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <a
                href="https://crazykid.moe/"
                target="_blank"
                rel="noreferrer"
                className="hover:text-ink"
              >
                联系作者
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/80">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs leading-relaxed text-muted sm:px-6">
          本站点为非官方粉丝项目，与 SEGA / 华立科技
          无任何从属关系。maimai、舞萌DX
          及相关标识归原权利方所有。本站仅索引公开曲目与门店数据，封面来自官方公开资源。
        </p>
      </div>
    </footer>
  );
}
