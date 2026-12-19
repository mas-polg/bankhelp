import { z } from "zod";
import type { ModelConnection } from "./analysis-config";

type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};

const deepSeekResponse = z.object({
  status: z.literal("completed"),
  output: z.array(z.object({
    type: z.string(),
    role: z.string().optional(),
    content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
  })),
});

function deepSeekOutput(payload: unknown): string {
  const { output } = deepSeekResponse.parse(payload);
  return output
    .filter((item) => item.type === "message" && item.role === "assistant")
    .flatMap((item) => item.content ?? [])
    .filter((part) => part.type === "output_text")
    .map((part) => part.text ?? "")
    .join("");
}

export async function requestStructuredOutput(
  connection: ModelConnection,
  name: string,
  output: z.ZodType,
  messages: Message[],
): Promise<unknown> {
  const { $schema: _schemaVersion, ...schema } = z.toJSONSchema(output, { target: "draft-7" });
  const deepSeek = connection.provider === "deepseek";
  const response = await fetch(deepSeek
    ? "https://api.deepseek.com/responses"
    : "https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${connection.apiKey}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
    redirect: "error",
    body: JSON.stringify(deepSeek ? {
      model: connection.model,
      input: messages,
      reasoning: { effort: "none" },
      max_output_tokens: 1500,
      text: { format: { type: "json_schema", name, schema } },
    } : {
      model: connection.model,
      store: false,
      messages,
      response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
    }),
  });

  if (!response.ok) throw new Error(`Model request failed (HTTP ${response.status})`);

  const payload = await response.json();
  if (deepSeek) return JSON.parse(deepSeekOutput(payload));

  const choice = payload.choices?.[0];
  if (choice?.finish_reason !== "stop" || choice.message?.refusal ||
      typeof choice.message?.content !== "string") {
    throw new Error("Model did not return a complete response");
  }

  return JSON.parse(choice.message.content);
}
