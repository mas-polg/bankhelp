import { UNKNOWN, type Analysis } from "./analysis";

export const examples: { title: string; text: string; analysis: Analysis }[] = [
  {
    title: "转账验证与客服等待",
    text: "每次转账都要验证好几次，实在太麻烦了。客服电话又等了二十分钟都没人接。希望简化验证步骤，也希望有人回电。",
    analysis: {
      emotion: "不满",
      intensity: "中",
      emotionQuote: "实在太麻烦了",
      intents: [
        { label: "业务流程", quote: "每次转账都要验证好几次" },
        { label: "等待时长", quote: "客服电话又等了二十分钟都没人接" },
      ],
      coreRequest: {
        summary: "希望简化转账验证步骤，并收到客服回电。",
        quote: "希望简化验证步骤，也希望有人回电",
      },
    },
  },
  {
    title: "费用疑问",
    text: "账单里多了一笔我没见过的手续费，有点担心。能帮我查一下这笔费用是怎么收的吗？",
    analysis: {
      emotion: "焦虑",
      intensity: "低",
      emotionQuote: "有点担心",
      intents: [{ label: "费用争议", quote: "多了一笔我没见过的手续费" }],
      coreRequest: {
        summary: "希望核实这笔手续费的收费原因。",
        quote: "能帮我查一下这笔费用是怎么收的吗？",
      },
    },
  },
  {
    title: "网点排队",
    text: "今天在网点排队等了挺久，有点不满意。希望柜台排队能快一点。",
    analysis: {
      emotion: "不满",
      intensity: "低",
      emotionQuote: "有点不满意",
      intents: [{ label: "等待时长", quote: "在网点排队等了挺久" }],
      coreRequest: { summary: "希望缩短柜台排队时间。", quote: "希望柜台排队能快一点" },
    },
  },
  {
    title: "疑似未授权交易",
    text: "我的账户有一笔转账不是我操作的。请帮我核实这笔交易。",
    analysis: {
      emotion: "平静",
      intensity: "低",
      emotionQuote: "请帮我核实这笔交易",
      intents: [{ label: "资金安全", quote: "有一笔转账不是我操作的" }],
      coreRequest: { summary: "希望核实一笔疑似未授权的转账。", quote: "请帮我核实这笔交易" },
    },
  },
  {
    title: "信息不足",
    text: "……",
    analysis: {
      emotion: UNKNOWN,
      intensity: "待判断",
      emotionQuote: "",
      intents: [{ label: UNKNOWN, quote: "" }],
      coreRequest: null,
    },
  },
];
