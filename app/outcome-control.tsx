"use client";

import { useRef, useState } from "react";
import { saveCaseEvent, type CaseOutcome } from "../lib/case-events";

type Props = {
  caseId: string | null;
  event: CaseOutcome;
  enabled: boolean;
  recorded: boolean;
  onRecorded: (event: CaseOutcome) => void;
};

const labels = {
  case_completed: "已处理",
  handoff_marked: "已转人工",
};

export default function OutcomeControl({ caseId, event, enabled, recorded, onRecorded }: Props) {
  const label = labels[event];
  const saving = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function mark() {
    if (!caseId || !enabled || recorded || saving.current) return;
    saving.current = true;
    setPending(true);
    setError("");

    try {
      await saveCaseEvent(caseId, event);
      onRecorded(event);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "处理记录保存失败，请重试。");
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      {recorded ? (
        <span role="status" className="intent">{label}</span>
      ) : (
        <>
          <p className="text-sm text-muted">
            {event === "case_completed" ? "完成处理后由你标记结果。" : "完成行内转交后由你标记结果。"}
          </p>
          <button type="button" className="primary" disabled={!caseId || !enabled || pending} onClick={mark}>
            {pending ? "正在记录…" : `标记${label}`}
          </button>
        </>
      )}
      {!caseId && <p role="status" className="w-full text-sm text-muted">处理记录暂不可用，请重新分析后重试。</p>}
      {error && <p role="alert" className="w-full rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}
