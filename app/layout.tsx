import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "银行客户差评处理助手",
  description: "识别脱敏客户反馈中的情绪与诉求，并生成可审核的回复草稿。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
