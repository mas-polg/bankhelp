import { z } from "zod";
import { analysisSchema, MAX_FEEDBACK_LENGTH, UNKNOWN, emotions, intensities, intents } from "./analysis";

export const MAX_REPLY_LENGTH = 700;

export const replyContextSchema = z.strictObject({
  caseId: z.uuid().optional(),
  feedback: z.string().trim().min(1).max(MAX_FEEDBACK_LENGTH),
  labels: z.strictObject({
    emotion: z.enum(emotions),
    intensity: z.enum(intensities),
    intents: z.array(z.enum(intents)).min(1).max(intents.length),
  }),
  coreRequest: analysisSchema.shape.coreRequest,
}).refine(({ feedback, labels, coreRequest }) =>
  new Set(labels.intents).size === labels.intents.length &&
  (!labels.intents.includes(UNKNOWN) || labels.intents.length === 1) &&
  (labels.emotion !== UNKNOWN || labels.intensity === "待判断") &&
  (!coreRequest || (
    coreRequest.summary.trim().length > 0 &&
    coreRequest.summary.length <= MAX_FEEDBACK_LENGTH &&
    coreRequest.quote.trim().length > 0 &&
    feedback.includes(coreRequest.quote)
  )),
);

export type ReplyContext = z.infer<typeof replyContextSchema>;
export type ReplyLabels = ReplyContext["labels"];

export type ReplySource = {
  id: string;
  name: string;
  version: string;
  excerpt: string;
};

export type GeneratedReply = {
  draft: string;
  sources: ReplySource[];
};

const unsupportedClaim = /(?:承诺|保证|肯定|一定)(?:会|能|可以|给您|为您)|(?:将|会|立即|马上|确认|已)(?:为您|给您)?(?:全额|足额|原路)?(?:赔偿|赔付|退款|退费|返还|免除)|(?:[0-9０-９一二两三四五六七八九十]+\s*(?:个?工作日|小时|分钟|天)内|今天|明天|当天)[^。！？\n]{0,12}(?:解决|办结|到账|退款|处理完成|回复您)|(?:根据|按照|依据|依照)(?:我行|本行|银行|相关)(?:的)?(?:规定|政策|制度|规则)/u;
const sensitiveNumber = /[0-9０-９](?:[ -]?[0-9０-９]){10,}/u;

export function replyIssue(value: string): string | null {
  const text = value.trim();
  if (!text) return "请输入回复正文。";
  if (text.length > MAX_REPLY_LENGTH) return `回复不能超过 ${MAX_REPLY_LENGTH} 字。`;
  if (sensitiveNumber.test(text)) return "草稿可能包含敏感号码，请删除后再确认。";
  if (unsupportedClaim.test(text)) return "草稿可能包含未经核实的承诺或政策，请修改后再确认。";
  return null;
}
