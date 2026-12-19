"use client";

import { useState, type FormEvent } from "react";
import {
  emotions, intensities, intents, MAX_FEEDBACK_LENGTH, UNKNOWN, type Analysis, type AnalysisMode,
} from "../lib/analysis";
import { examples } from "../lib/examples";

import type { ReplyLabels as Labels } from "../lib/reply";
import type { CaseOutcome } from "../lib/case-events";
import OutcomeControl from "./outcome-control";
import ReplyPanel from "./reply-panel";
import WorkbenchHeader from "./workbench-header";
import RiskSummary from "./risk-summary";
import { handoffMessage, requiresHandoff, type RiskAssessment } from "../lib/risk";

function labelsFrom(analysis: Analysis): Labels {
  return {
    emotion: analysis.emotion,
    intensity: analysis.intensity,
    intents: analysis.intents.map(({ label }) => label),
  };
}

export default function Workbench({ mode }: { mode: AnalysisMode }) {
  const [feedback, setFeedback] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [caseRecord, setCaseRecord] = useState<{ id: string; outcome?: CaseOutcome } | null>(null);
  const [risk, setRisk] = useState<RiskAssessment | null>(null);
  const [labels, setLabels] = useState<Labels | null>(null);
  const [draft, setDraft] = useState<Labels | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function changeFeedback(value: string) {
    setFeedback(value);
    setAnalysis(null);
    setRisk(null);
    setCaseRecord(null);
    setLabels(null);
    setDraft(null);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!feedback.trim() || pending || mode === "model-unconfigured") return;

    setPending(true);
    setError("");
    setAnalysis(null);
    setRisk(null);
    setCaseRecord(null);
    setLabels(null);
    setDraft(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "识别失败，请重试或人工判断。");
        return;
      }
      setRisk(data.risk);
      setCaseRecord(data.caseId ? { id: data.caseId } : null);
      if (data.analysis) {
        setAnalysis(data.analysis);
        setLabels(labelsFrom(data.analysis));
      } else {
        setError("暂时无法识别情绪与意图。请重试，或人工判断这条反馈。");
      }
    } catch {
      setError("暂时无法连接识别服务，请重试或人工判断。");
    } finally {
      setPending(false);
    }
  }

  function toggleIntent(label: Labels["intents"][number]) {
    setDraft((current) => {
      if (!current) return current;
      const selected = current.intents.includes(label);
      const next = selected
        ? current.intents.filter((intent) => intent !== label)
        : label === UNKNOWN ? [UNKNOWN] : [...current.intents.filter((intent) => intent !== UNKNOWN), label];
      return { ...current, intents: next.length ? next : [UNKNOWN] };
    });
  }

  function recordOutcome(outcome: CaseOutcome) {
    setCaseRecord((current) => current && current.id === caseRecord?.id
      ? { ...current, outcome }
      : current);
  }

  const active = draft ?? labels;
  const handoff = risk !== null && requiresHandoff(risk);
  const replyContext = analysis && labels && risk && !handoff
    ? { caseId: caseRecord?.id, feedback: feedback.trim(), labels, coreRequest: analysis.coreRequest }
    : null;
  const corrected = analysis && labels && (
    analysis.emotion !== labels.emotion ||
    analysis.intensity !== labels.intensity ||
    analysis.intents.length !== labels.intents.length ||
    analysis.intents.some(({ label }) => !labels.intents.includes(label))
  );

  return (
    <>
      <WorkbenchHeader current="workbench" mode={mode} />

      <main className="mx-auto max-w-292 px-5 pt-11 pb-12 sm:px-8 sm:pt-15">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight sm:text-[2.4rem]">差评分析与回复</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          识别客户情绪、投诉意图和风险，再决定起草回复或转人工。
        </p>

        <div className="mt-8 grid items-start gap-5 lg:grid-cols-[1fr_1.08fr]">
          <form className="panel" onSubmit={submit} aria-busy={pending}>
            <div className="panel-header">
              <h2 className="text-base font-semibold">客户差评</h2>
              {feedback.length > 0 && (
                <button type="button" className="text-button" disabled={pending} onClick={() => changeFeedback("")}>清空</button>
              )}
            </div>
            <div className="p-5 sm:p-6">
              <label htmlFor="feedback" className="mb-2 block text-sm font-medium">反馈原文</label>
              <div className="input-wrap">
                <textarea
                  id="feedback"
                  value={feedback}
                  onChange={(event) => changeFeedback(event.target.value)}
                  disabled={pending}
                  maxLength={MAX_FEEDBACK_LENGTH}
                  aria-describedby="privacy-note"
                  placeholder="在此粘贴已脱敏的客户反馈…"
                  className="block min-h-39 w-full resize-y px-3.5 py-3 text-sm leading-7 placeholder:text-slate-400"
                />
                <div className="px-3.5 pb-2 text-right text-xs text-muted">{feedback.length} / {MAX_FEEDBACK_LENGTH}</div>
              </div>
              <p id="privacy-note" className="mt-3 text-xs leading-5 text-muted">请先删除姓名、卡号、身份证号等个人信息。</p>

              {mode === "demo" && (
                <div className="mt-6 border-t border-line pt-5">
                  <p className="mb-2.5 text-xs font-medium text-muted">载入虚构示例</p>
                  <div className="flex flex-wrap gap-2">
                    {examples.map((example) => (
                      <button className="sample" type="button" key={example.title} disabled={pending}
                        aria-pressed={feedback === example.text}
                        onClick={() => changeFeedback(example.text)}>
                        {example.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mode === "model-unconfigured" && (
                <p role="status" className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  在项目的 .env.local 填写所选模型服务的 API 密钥并重启后，即可分析自拟差评。
                </p>
              )}
              {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm leading-relaxed text-red-800">{error}</p>}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                {mode === "demo" && <p className="text-xs text-muted">演示模式支持上方示例</p>}
                <button type="submit" className="primary ml-auto" disabled={!feedback.trim() || pending || mode === "model-unconfigured"}>
                  {pending ? "正在分析…" : "分析差评"} <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </form>

          <section className="panel" aria-labelledby="result-title" aria-busy={pending}>
            <div className="panel-header">
              <h2 id="result-title" className="text-base font-semibold">识别结果</h2>
              {labels && !draft && !caseRecord?.outcome && (
                <button type="button" className="text-button" onClick={() => setDraft(labels)}>修正标签</button>
              )}
              {draft && <span className="text-xs font-medium text-accent">修正中</span>}
            </div>

            {analysis && active ? (
              <div className="p-5 sm:p-6">
                {corrected && !draft && <p role="status" className="mb-4 text-xs font-medium text-accent">标签已手动修正</p>}
                <div className="grid grid-cols-2 gap-3">
                  <div className="result-tile">
                    <label htmlFor={draft ? "emotion" : undefined} className="text-xs text-muted">客户情绪</label>
                    {draft ? (
                      <select id="emotion" value={draft.emotion} className="select"
                        onChange={(event) => {
                          const emotion = event.target.value as Labels["emotion"];
                          setDraft({ ...draft, emotion, intensity: emotion === UNKNOWN ? "待判断" : draft.intensity });
                        }}>
                        {emotions.map((value) => <option key={value}>{value}</option>)}
                      </select>
                    ) : <p className="mt-1 font-semibold">{active.emotion}</p>}
                  </div>
                  <div className="result-tile">
                    <label htmlFor={draft ? "intensity" : undefined} className="text-xs text-muted">情绪强度</label>
                    {draft ? (
                      <select id="intensity" value={draft.intensity} className="select" disabled={draft.emotion === UNKNOWN}
                        onChange={(event) => setDraft({ ...draft, intensity: event.target.value as Labels["intensity"] })}>
                        {intensities.map((value) => <option key={value}>{value}</option>)}
                      </select>
                    ) : <p className="mt-1 font-semibold">{active.intensity}</p>}
                  </div>
                </div>

                <fieldset className="mt-5">
                  <legend className="text-sm font-semibold">投诉意图</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {draft ? intents.map((intent) => (
                      <label key={intent} className="sample has-checked:border-accent has-checked:bg-accent-soft">
                        <input type="checkbox" className="mr-1.5 accent-accent" checked={draft.intents.includes(intent)}
                          onChange={() => toggleIntent(intent)} />
                        {intent}
                      </label>
                    )) : active.intents.map((intent) => <span key={intent} className="intent">{intent}</span>)}
                  </div>
                </fieldset>

                {draft && (
                  <div className="mt-4 flex justify-end gap-2">
                    <button type="button" className="sample" onClick={() => setDraft(null)}>取消</button>
                    <button type="button" className="primary" onClick={() => { setLabels(draft); setDraft(null); }}>保存修正</button>
                  </div>
                )}

                <h3 className="mt-5 text-sm font-semibold">核心诉求</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{analysis.coreRequest?.summary ?? "待判断"}</p>

                <h3 className="mt-5 border-t border-line pt-4 text-sm font-semibold">
                  {corrected ? "原始识别依据" : "原文依据"}
                </h3>
                <ul className="mt-2 space-y-2 text-sm leading-relaxed">
                  {analysis.emotionQuote && (
                    <li className="quote"><strong>{analysis.emotion} · 强度{analysis.intensity}</strong>「{analysis.emotionQuote}」</li>
                  )}
                  {analysis.intents.filter(({ quote }) => quote).map(({ label, quote }) => (
                    <li key={label} className="quote"><strong>{label}</strong>「{quote}」</li>
                  ))}
                  {analysis.coreRequest && (
                    <li className="quote"><strong>核心诉求</strong>「{analysis.coreRequest.quote}」</li>
                  )}
                  {!analysis.emotionQuote && analysis.intents.every(({ quote }) => !quote) &&
                    !analysis.coreRequest && <li className="text-muted">原文信息不足</li>}
                </ul>
              </div>
            ) : risk ? null : (
              <div className="grid min-h-86 place-items-center px-6 py-14 text-center" role="status">
                <div>
                  <div aria-hidden="true" className="empty-icon"><i /><i /><i /></div>
                  <p className="mt-5 font-semibold">{pending ? "正在识别客户反馈" : "等待分析"}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">分析完成后，情绪、投诉意图和原文依据会显示在这里。</p>
                </div>
              </div>
            )}
            {risk && <RiskSummary risk={risk} />}
          </section>

          {handoff ? (
            <section className="panel lg:col-span-2" aria-labelledby="handoff-title">
              <div className="panel-header">
                <h2 id="handoff-title" className="text-base font-semibold">人工介入</h2>
              </div>
              <div className="p-5 sm:p-6">
                <p role="status" className="text-sm font-medium">{handoffMessage}</p>
                <p className="mt-2 text-sm text-muted">普通回复的生成和复制已停用。</p>
                <OutcomeControl
                  caseId={caseRecord?.id ?? null}
                  event="handoff_marked"
                  enabled
                  recorded={caseRecord?.outcome === "handoff_marked"}
                  onRecorded={recordOutcome}
                />
              </div>
            </section>
          ) : (
            <ReplyPanel
              key={replyContext ? JSON.stringify([replyContext.caseId, replyContext.feedback, replyContext.labels]) : "empty"}
              context={replyContext}
              editingLabels={draft !== null}
              completed={caseRecord?.outcome === "case_completed"}
              onCompleted={recordOutcome}
              onHandoff={(next, escalationSaved) => {
                setRisk((current) => current === risk ? next : current);
                if (!escalationSaved) {
                  setCaseRecord((current) => current === caseRecord ? null : current);
                }
              }}
            />
          )}
        </div>
      </main>
    </>
  );
}
