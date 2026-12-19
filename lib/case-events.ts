import { z } from "zod";

export const caseEventSchema = z.strictObject({
  case_id: z.uuid(),
  event: z.enum(["draft_copied", "case_completed", "handoff_marked"]),
});

export type CaseEvent = z.infer<typeof caseEventSchema>["event"];
export type CaseOutcome = Exclude<CaseEvent, "draft_copied">;

export async function saveCaseEvent(caseId: string, event: CaseEvent) {
  const response = await fetch("/api/case-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ case_id: caseId, event }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error ?? "处理记录保存失败，请重试。");
  }
}
