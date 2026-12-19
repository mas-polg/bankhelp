import Link from "next/link";
import type { AnalysisMode } from "../lib/analysis";

type Props = {
  current: "workbench" | "stats";
  mode?: AnalysisMode;
};

const modeLabels = {
  demo: "本地演示",
  model: "模型分析",
  "model-unconfigured": "模型模式 · 待配置",
};

export default function WorkbenchHeader({ current, mode }: Props) {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex min-h-17 max-w-292 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 sm:px-8">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="brand-mark"><i /><i /><i /></span>
          <span className="text-sm font-semibold tracking-wide sm:text-base">银行客户差评处理助手</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <nav aria-label="主导航" className="flex items-center gap-1">
            {([
              { page: "workbench", href: "/", label: "工作台" },
              { page: "stats", href: "/pilot-stats", label: "试点统计" },
            ] as const).map(({ page, href, label }) => (
              <Link href={href} key={page} prefetch={page === "stats" ? false : undefined} aria-current={current === page ? "page" : undefined}
                className="rounded-lg px-2.5 py-1.5 text-sm text-muted hover:bg-canvas aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-accent">
                {label}
              </Link>
            ))}
          </nav>
          {mode && <span className="mode"><i />{modeLabels[mode]}</span>}
        </div>
      </div>
    </header>
  );
}
