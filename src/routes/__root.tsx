import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { OG_IMAGE, OG_IMAGE_ALT, SITE_KEYWORDS, SITE_NAME } from "@/lib/seo";
import appCss from "../styles.css?url";

const APP_NAME = "maimai-net.cn - 舞萌DX国服非官方粉丝站";

// Search-console ownership tokens. Google Search Console and 百度搜索资源平台
// both gate sitemap submission behind verification; leaving them unset simply
// omits the tags.
const googleVerification = import.meta.env.VITE_GOOGLE_VERIFICATION;
const baiduVerification = import.meta.env.VITE_BAIDU_VERIFICATION;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Per-page routes override the title/description/og pairs below; these
      // stay as the fallback for routes that ship no head of their own.
      { title: APP_NAME },
      {
        name: "description",
        content:
          "非官方舞萌DX 国服资讯站。开源歌曲数据库、封面索引与随机抽歌。",
      },
      { name: "keywords", content: SITE_KEYWORDS.join(",") },
      { name: "apple-mobile-web-app-title", content: "maimai-net.cn" },
      { name: "theme-color", content: "#c9b6f0" },
      // Baidu uses this to serve one responsive URL to both indexes instead of
      // hunting for a separate mobile site.
      { name: "applicable-device", content: "pc,mobile" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "zh_CN" },
      { property: "og:title", content: APP_NAME },
      {
        property: "og:description",
        content: "非官方舞萌DX 国服资讯站与歌曲数据库。",
      },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: OG_IMAGE_ALT },
      ...(googleVerification
        ? [{ name: "google-site-verification", content: googleVerification }]
        : []),
      ...(baiduVerification
        ? [{ name: "baidu-site-verification", content: baiduVerification }]
        : []),
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/dila-bear.png" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      {
        rel: "apple-touch-icon",
        href: "/icons/apple-touch-icon.png",
        sizes: "180x180",
      },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;500;700;800&family=Noto+Sans+SC:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  component: () => (
    <html lang="zh-CN" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
