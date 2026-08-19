import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StreamIn } from "@/components/stream-in";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <div className="flex min-h-dvh flex-col text-ink">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-6 py-20">
        <StreamIn className="w-full max-w-lg">
          <div className="rounded-2xl bg-white/70 px-8 py-16 text-center shadow-card backdrop-blur-md">
            <p className="font-display text-xs font-bold tracking-[0.18em] text-pink">
              HOME
            </p>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
              主页建设中...
            </h1>
          </div>
        </StreamIn>
      </main>
      <SiteFooter />
    </div>
  );
}