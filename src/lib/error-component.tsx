import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center text-ink">
      <span className="text-pink" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="font-display text-lg font-bold">页面出了一点问题</h1>
      <p className="max-w-md text-sm break-words text-muted">
        {error.message || "发生了未预期的错误，请刷新后再试。"}
      </p>
    </main>
  );
}
