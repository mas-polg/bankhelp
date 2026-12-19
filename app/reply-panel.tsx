"use client";

import { useEffect, useRef, useState } from "react";
import { saveCaseEvent, type CaseOutcome } from "../lib/case-events";
import OutcomeControl from "./outcome-control";
import { MAX_REPLY_LENGTH, replyIssue, type GeneratedReply, type ReplyContext, type ReplySource } from "../lib/reply";

import { requiresHandoff, riskSchema, type RiskAssessment } from "../lib/risk";

type Props = {
  context: ReplyContext | null;
  editingLabels: boolean;
  completed: boolean;
  onCompleted: (event: CaseOutcome) => void;
  onHandoff: (risk: RiskAssessment, escalationSaved: boolean) => void;
};

export default function ReplyPanel({ context, editingLabels, completed, onCompleted, onHandoff }: Props) {
  const [reply, setReply] = useState<string | null>(null);
  const [sources, setSources] = useState<ReplySource[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyRecorded, setCopyRecorded] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const issue = reply === null ? null : replyIssue(reply);
  const activeSources = sources.filter(({ excerpt }) => reply?.includes(excerpt));
  const reviewDisabled = completed || editingLabels || generating || copying;
  const canReview = !issue && !reviewDisabled;

  async function generate() {
    if (!context || reviewDisabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setGenerating(true);
    setConfirmed(false);
    setCopied(false);
    setCopyRecorded(false);
    setError("");

    try {
      const response = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(context),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 403) {
          const risk = riskSchema.safeParse(data.risk);
          if (risk.success && requiresHandoff(risk.data)) {
            onHandoff(risk.data, data.escalationSaved !== false);
            return;
          }
        }
        setError(data.error ?? "生成失败，请重试或人工处理。");
        return;
      }
      const result: GeneratedReply = data;
      setReply(result.draft);
      setSources(result.sources);
    } catch {
      if (!controller.signal.aborted) setError("暂时无法连接生成服务，请重试或人工处理。");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setGenerating(false);
    }
  }

  async function copy() {
    if (reply === null || !confirmed || !canReview) return;
    setCopying(true);
    setCopied(false);
    setCopyRecorded(false);
    setError("");

    try {
      await navigator.clipboard.writeText(reply.trim());
      setCopied(true);
      if (context?.caseId) {
        await saveCaseEvent(context.caseId, "draft_copied").then(
          () => setCopyRecorded(true),
          () => setError("回复已复制，但复制记录保存失败。请重新复制后再标记处理结果。"),
        );
      }
    } catch {
      setError("未能写入剪贴板。请允许剪贴板访问后重试。");
    } finally {
      setCopying(false);
    }
  }

  return (
    <section className="panel lg:col-span-2" aria-labelledby="reply-title">
      <div className="panel-header">
        <h2 id="reply-title" className="text-base font-semibold">AI 回复草稿</h2>
        <button type="button" className="sample" onClick={generate}
          disabled={!context || reviewDisabled}>
          {generating ? "正在生成…" : reply === null ? "生成回复" : "重新生成"}
        </button>
      </div>
      <div className="p-5 sm:p-6">
        {editingLabels && (
          <p role="status" className="mb-3 text-sm text-accent">请先保存或取消标签修正。</p>
        )}
        {reply === null ? (
          <p role="status" className="text-sm leading-relaxed text-muted">
            {generating ? "正在根据当前识别结果起草回复。" : context
              ? "根据当前识别结果生成草稿，可编辑并审核后复制。"
              : "完成差评分析后，即可生成回复草稿。"}
          </p>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap justify-between gap-2">
              <label htmlFor="reply-text" className="text-sm font-medium">回复正文</label>
            </div>
            <div className="input-wrap">
              <textarea
                id="reply-text"
                value={reply}
                readOnly={reviewDisabled}
                maxLength={MAX_REPLY_LENGTH}
                onChange={(event) => {
                  setReply(event.target.value);
                  setConfirmed(false);
                  setCopied(false);
                  setCopyRecorded(false);
                  setError("");
                }}
                className="block min-h-28 w-full resize-y px-3.5 py-3 text-sm leading-7"
              />
            </div>

            <section className="mt-4 rounded-xl border border-line bg-canvas/40 p-3.5" aria-labelledby="draft-sources">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h3 id="draft-sources" className="text-sm font-semibold">草稿引用</h3>
                {activeSources.length > 0 && <span className="text-xs text-muted">虚构演示资料</span>}
              </div>
              {activeSources.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {activeSources.map(({ id, name, version }) => (
                    <li key={id} className="intent">{name} · {version}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-sm text-muted">
                  {sources.length > 0 ? "当前正文无原样引用的资料片段。" : "未找到相关资料，已生成中性回复。"}
                </p>
              )}
            </section>

            {issue && <p role="status" className="mt-2 text-sm text-red-800">{issue}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-start gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-accent"
                  checked={confirmed}
                  disabled={!canReview}
                  onChange={(event) => {
                    setConfirmed(event.target.checked);
                    setCopied(false);
                    setCopyRecorded(false);
                  }}
                />
                已确认当前回复准确、适当
              </label>
              <button type="button" className="primary" disabled={!confirmed || !canReview} onClick={copy}>
                {copying ? "正在复制…" : "复制回复"}
              </button>
            </div>
            {copied && <p role="status" className="mt-3 text-sm text-accent">已复制到剪贴板。</p>}
            <OutcomeControl
              caseId={context?.caseId ?? null}
              event="case_completed"
              enabled={copyRecorded && !reviewDisabled}
              recorded={completed}
              onRecorded={onCompleted}
            />
          </>
        )}
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm leading-relaxed text-red-800">{error}</p>}
      </div>
    </section>
  );
}
