import { z } from "zod";

const levels = ["low", "medium", "high", "review"] as const;

export const riskLabels = {
  low: "低风险",
  medium: "中风险",
  high: "高风险",
  review: "待人工判断",
} satisfies Record<(typeof levels)[number], string>;

export const riskReasons = {
  "一般操作或等待体验": "low",
  "服务争议": "medium",
  "费用争议": "medium",
  "事实需核实": "medium",
  "疑似资金异常": "high",
  "疑似诈骗或未经授权交易": "high",
  "涉及敏感数据": "high",
  "涉及监管投诉": "high",
  "无法排除敏感事项": "review",
  "信息不足": "review",
  "风险识别暂不可用": "review",
} as const;

export type RiskReason = keyof typeof riskReasons;
const reasonOptions = Object.keys(riskReasons) as RiskReason[];

export const riskSchema = z.strictObject({
  level: z.enum(levels),
  evidence: z.array(z.strictObject({
    reason: z.enum(reasonOptions),
    quote: z.string(),
  })),
});

export type RiskAssessment = z.infer<typeof riskSchema>;

export function requiresHandoff(risk: RiskAssessment): boolean {
  return risk.level === "high" || risk.level === "review";
}

export const handoffMessage = "请按行内客诉流程转人工处理。";
