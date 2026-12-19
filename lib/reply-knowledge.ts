import type { ReplyContext, ReplyLabels, ReplySource } from "./reply";

type KnowledgeEntry = ReplySource & {
  intent: ReplyLabels["intents"][number];
  matches: RegExp[];
};

// Fictional reference entries for the local MVP. Only the reply-ready excerpts reach the draft.
const entries: KnowledgeEntry[] = [
  {
    id: "transfer-verification",
    name: "转账验证排查说明",
    version: "v0.2",
    intent: "业务流程",
    matches: [/转账|汇款/u, /验证|校验/u],
    excerpt: "如果验证反复出现，可以记录发生的操作步骤和页面提示文字，便于核对。请勿提供验证码。",
  },
  {
    id: "fee-details",
    name: "手续费明细核对指南",
    version: "v0.1",
    intent: "费用争议",
    matches: [/手续费|服务费|扣费|收费/u],
    excerpt: "关于这笔费用，可先核对账单中的费用名称、扣费日期和金额，再核实收费原因。",
  },
  {
    id: "support-callback",
    name: "客服等候与回电服务话术",
    version: "v0.3",
    intent: "等待时长",
    matches: [/客服|热线/u, /回电|回拨/u],
    excerpt: "如您希望后续联系，可以说明方便沟通的时段，供后续联系时参考。",
  },
];

export function retrieveReplySources({ labels, feedback }: ReplyContext): ReplySource[] {
  return entries
    .filter(({ intent, matches }) =>
      labels.intents.includes(intent) && matches.every((pattern) => pattern.test(feedback)),
    )
    .slice(0, 2)
    .map(({ id, name, version, excerpt }) => ({ id, name, version, excerpt }));
}
