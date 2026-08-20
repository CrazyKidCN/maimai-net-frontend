import { Link, createFileRoute } from "@tanstack/react-router";
import { BrandMark } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/login")({
  head: () =>
    seo({
      title: "登录 | maimai-net.cn",
      description: "登录 maimai-net.cn。曲库浏览与随机抽歌无需登录。",
      path: "/login",
      noindex: true,
    }),
  component: Login,
});

function Login() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-ink">
      <div className="w-full max-w-sm rounded-2xl bg-white/75 p-7 shadow-card backdrop-blur-md">
        <Link to="/" className="flex items-center gap-2">
          <BrandMark />
          <span className="font-display font-bold">maimai-net.cn</span>
        </Link>
        <h1 className="mt-6 font-display text-2xl font-extrabold">登录</h1>
        <p className="mt-2 text-sm text-muted">
          使用 Google 或 X 账号继续。曲库浏览无需登录。
        </p>
        <div className="mt-6 space-y-2.5">
          {authEnabled ? (
            GROK_PROVIDERS.map((p) => (
              <Button
                key={p.providerId}
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
              >
                使用 {p.label} 继续
              </Button>
            ))
          ) : (
            <p className="text-sm text-muted">登录已关闭。</p>
          )}
        </div>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center text-sm font-medium text-muted hover:text-ink"
        >
          返回首页
        </Link>
      </div>
    </main>
  );
}
