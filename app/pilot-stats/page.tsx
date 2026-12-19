import type { Metadata } from "next";
import { connection } from "next/server";
import { getAnalysisConfig } from "../../lib/analysis-config";
import { getWeeklyPilotStats } from "../../lib/pilot-stats";
import WorkbenchHeader from "../workbench-header";

export const metadata: Metadata = { title: "试点统计｜银行客户差评处理助手" };

const formatPercent = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 1 });

const formatDurationNumber = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 });

function formatHandlingTime(milliseconds: number) {
  if (milliseconds < 1000) return "不足 1 秒";
  if (milliseconds < 60000) return `${formatDurationNumber.format(milliseconds / 1000)} 秒`;
  if (milliseconds < 3600000) return `${formatDurationNumber.format(milliseconds / 60000)} 分钟`;
  return `${formatDurationNumber.format(milliseconds / 3600000)} 小时`;
}

export default async function PilotStats() {
  await connection();
  const weeks = await getWeeklyPilotStats().catch(() => null);

  return (
    <>
      <WorkbenchHeader current="stats" mode={getAnalysisConfig().mode} />
      <main className="mx-auto max-w-292 px-5 pt-11 pb-12 sm:px-8 sm:pt-15">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight sm:text-[2.4rem]">试点统计</h1>
        <p id="stats-basis" className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          已复制回复、已处理和已转人工按各自的事件时间归周。各项按案例去重，每周从 UTC 周一开始。
        </p>

        <p id="adoption-basis" className="mt-2 text-sm leading-relaxed text-muted">
          回复采纳率按普通客诉首次生成草稿的周统计。审核复制并标记已处理后，采纳数计回该周。
        </p>

        <p id="efficiency-basis" className="mt-2 text-sm leading-relaxed text-muted">
          处理效率按普通客诉标记已处理的周统计。耗时从提交开始，样本须有提交和已处理两条记录。
        </p>

        <p id="effective-basis" className="mt-2 text-sm leading-relaxed text-muted">
          周有效 AI 辅助处理量统计先审核复制、再标记已处理的普通客诉，计入标记已处理的周。
        </p>

        <section className="panel mt-8" aria-labelledby="weekly-title">
          <div className="panel-header">
            <h2 id="weekly-title" className="text-base font-semibold">每周案例数</h2>
          </div>

          {weeks ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm" aria-labelledby="weekly-title" aria-describedby="stats-basis adoption-basis efficiency-basis effective-basis">
                <thead className="border-b border-line bg-canvas/75 text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-3 py-3 font-medium sm:px-6">周区间</th>
                    <th scope="col" className="px-2 py-3 text-right font-medium whitespace-nowrap sm:px-6">已复制回复</th>
                    <th scope="col" className="px-2 py-3 text-right font-medium whitespace-nowrap sm:px-6">已处理</th>
                    <th scope="col" className="px-2 py-3 text-right font-medium whitespace-nowrap sm:px-6">已转人工</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap sm:px-6">
                      回复采纳率 <span className="mt-0.5 block font-normal">采纳 / 生成</span>
                    </th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap sm:px-6">
                      处理效率 <span className="mt-0.5 block font-normal">耗时中位数</span>
                    </th>
                    <th scope="col" className="bg-accent-soft px-3 py-3 text-right font-semibold whitespace-nowrap text-accent sm:px-6">
                      周有效 AI 辅助处理量 <span className="mt-0.5 block font-normal">北极星指标</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {weeks.map(({ start, end, current, copied, completed, handoff, generated, adopted, medianHandlingMs, handlingSamples, effective }) => (
                    <tr key={start} className="hover:bg-canvas/55">
                      <th scope="row" className="px-3 py-4 text-xs font-medium sm:px-6 sm:text-sm">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span><time dateTime={start}>{start}</time> 至 <time dateTime={end}>{end}</time></span>
                          {current && <span className="intent">本周</span>}
                        </div>
                      </th>
                      <td className="px-2 py-4 text-right tabular-nums sm:px-6">{copied}</td>
                      <td className="px-2 py-4 text-right tabular-nums sm:px-6">{completed}</td>
                      <td className="px-2 py-4 text-right tabular-nums sm:px-6">{handoff}</td>
                      <td className="px-3 py-4 text-right whitespace-nowrap tabular-nums sm:px-6">
                        {generated > 0 ? (
                          <>
                            <span className="font-semibold text-accent">{formatPercent.format(adopted / generated)}</span>
                            <span className="mt-0.5 block text-xs text-muted">{adopted} / {generated}</span>
                          </>
                        ) : <span className="text-muted" aria-label="无草稿生成记录">—</span>}
                      </td>
                      <td className="px-3 py-4 text-right whitespace-nowrap tabular-nums sm:px-6">
                        {medianHandlingMs === null
                          ? <span className="text-muted" aria-label="无有效耗时样本">—</span>
                          : <span className="font-semibold text-accent">{formatHandlingTime(medianHandlingMs)}</span>}
                        <span className="mt-0.5 block text-xs text-muted">{handlingSamples} 个样本</span>
                      </td>
                      <td className="bg-accent-soft/55 px-3 py-4 text-right font-semibold text-accent tabular-nums sm:px-6">{effective}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {weeks.length === 1 && weeks.every(({ copied, completed, handoff, generated }) => copied + completed + handoff + generated === 0) && (
                <p className="border-t border-line px-3 py-4 text-sm text-muted sm:px-6">暂无处理事件。</p>
              )}
            </div>
          ) : (
            <p role="alert" className="p-5 text-sm text-red-800 sm:p-6">暂时无法读取统计数据，请刷新重试。</p>
          )}
        </section>
      </main>
    </>
  );
}
