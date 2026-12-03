const TELEGRAM_API_BASE = "https://api.telegram.org";

type SendMessageOptions = {
  parseMode?: "HTML" | "Markdown";
};

type TelegramApiResponse = {
  ok: boolean;
  result: Record<string, unknown>;
};

function requireBotToken(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not set");
  }
  return token;
}

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  options: SendMessageOptions = {}
): Promise<TelegramApiResponse> {
  const res = await fetch(
    `${TELEGRAM_API_BASE}/bot${requireBotToken()}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: options.parseMode,
      }),
    }
  );

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Telegram sendMessage failed (${res.status}): ${detail}`);
  }

  return (await res.json()) as TelegramApiResponse;
}
