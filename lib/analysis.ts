import { z } from "zod";

export const MAX_FEEDBACK_LENGTH = 2000;
export const UNKNOWN = "其他/待判断" as const;
export const emotions = ["平静", "不满", "焦虑", "愤怒", UNKNOWN] as const;
export const intensities = ["低", "中", "高", "待判断"] as const;
export const intents = [
  "服务态度", "等待时长", "业务流程", "费用争议", "资金安全", UNKNOWN,
] as const;

export const analysisSchema = z.strictObject({
  emotion: z.enum(emotions),
  intensity: z.enum(intensities),
  emotionQuote: z.string(),
  intents: z.array(z.strictObject({
    label: z.enum(intents),
    quote: z.string(),
  })),
  coreRequest: z.strictObject({
    summary: z.string(),
    quote: z.string(),
  }).nullable(),
});

export type Analysis = z.infer<typeof analysisSchema>;
export type AnalysisMode = "demo" | "model" | "model-unconfigured";

export function validateAnalysis(raw: unknown, feedback: string): Analysis {
  const result = analysisSchema.parse(raw);
  const isQuote = (value: string) => Boolean(value.trim()) && feedback.includes(value);
  const labels = result.intents.map((item) => item.label);

  if (
    (result.emotion === UNKNOWN
      ? result.emotionQuote !== "" || result.intensity !== "待判断"
      : !isQuote(result.emotionQuote)) ||
    labels.length === 0 ||
    new Set(labels).size !== labels.length ||
    (labels.includes(UNKNOWN) && labels.length > 1) ||
    result.intents.some(({ label, quote }) => label === UNKNOWN ? quote !== "" : !isQuote(quote)) ||
    (result.coreRequest && (!result.coreRequest.summary.trim() || !isQuote(result.coreRequest.quote)))
  ) {
    throw new Error("Invalid analysis evidence");
  }

  return result;
}
