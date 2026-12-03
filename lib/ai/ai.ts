export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ChatCompletionResponse = {
  choices: { message: { content: string } }[];
};

const DEFAULT_ILMU_BASE_URL = "https://api.ilmu.ai/v1";
const DEFAULT_ILMU_MODEL = "ilmu-mini-v3.3";

export async function chatCompletion(messages: AiMessage[]): Promise<string> {
  const apiKey = process.env.ILMU_API_KEY;
  if (!apiKey) {
    throw new Error("ILMU_API_KEY is not set");
  }

  const baseUrl = process.env.ILMU_BASE_URL ?? DEFAULT_ILMU_BASE_URL;
  const model = process.env.ILMU_MODEL ?? DEFAULT_ILMU_MODEL;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, messages }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Ilmu chat completion failed (${res.status}): ${detail}`);
  }

  const data = (await res.json()) as ChatCompletionResponse;
  return data.choices[0]?.message?.content ?? "";
}
