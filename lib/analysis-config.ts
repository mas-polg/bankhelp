import type { AnalysisMode } from "./analysis";

export type ModelProvider = "openai" | "deepseek";
export type ModelConnection = { provider: ModelProvider; apiKey: string; model: string };

const defaults = { openai: "gpt-4o-mini", deepseek: "deepseek-flash" };
const env = {
  openai: { key: "OPENAI_API_KEY", model: "OPENAI_MODEL" },
  deepseek: { key: "DEEPSEEK_API_KEY", model: "DEEPSEEK_MODEL" },
} as const;

export function getAnalysisConfig(): {
  mode: AnalysisMode;
  connection?: ModelConnection;
} {
  const requested = process.env.MODEL_PROVIDER?.trim();
  const provider = requested === "deepseek" || (!requested && process.env.DEEPSEEK_API_KEY?.trim())
    ? "deepseek" : "openai";
  if (process.env.ANALYSIS_MODE === "demo") return { mode: "demo" };
  if (requested && requested !== "deepseek" && requested !== "openai") {
    return { mode: "model-unconfigured" };
  }

  const apiKey = process.env[env[provider].key]?.trim();
  if (apiKey) {
    const model = process.env[env[provider].model]?.trim() || defaults[provider];
    return { mode: "model", connection: { provider, apiKey, model } };
  }

  return { mode: process.env.ANALYSIS_MODE === "model" ? "model-unconfigured" : "demo" };
}

export const modelConfigurationMessage = "请在本地配置所选模型服务的 API 密钥后重启工作台。";
