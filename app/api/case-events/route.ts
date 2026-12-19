import { caseEventSchema } from "../../../lib/case-events";
import { storeCaseEvent } from "../../../lib/case-store";

export async function POST(request: Request) {
  const parsed = caseEventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "处理记录请求无效。" }, { status: 400 });
  }

  try {
    const result = await storeCaseEvent(parsed.data.case_id, parsed.data.event);
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: result.status });
    }
    return Response.json(result.record);
  } catch {
    return Response.json({ error: "处理记录保存失败，请重试。" }, { status: 503 });
  }
}
