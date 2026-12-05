import "server-only";

const TELEGRAM_API_BASE = "https://api.telegram.org";
const LINK_CODE_LENGTH = 12;
const LINK_CODE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export type SendMessageOptions = {
  parse_mode?: string;
  reply_markup?: object;
};

export type EditMessageTextOptions = {
  parse_mode?: string;
  reply_markup?: object;
};

export type TelegramApiResponse = {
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

async function callTelegramApi(
  method: string,
  payload: Record<string, unknown>
): Promise<TelegramApiResponse> {
  const res = await fetch(
    `${TELEGRAM_API_BASE}/bot${requireBotToken()}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Telegram ${method} failed (${res.status}): ${detail}`);
  }

  return (await res.json()) as TelegramApiResponse;
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  options: SendMessageOptions = {}
): Promise<TelegramApiResponse> {
  return callTelegramApi("sendMessage", { chat_id: chatId, text, ...options });
}

export async function sendTelegramPhoto(
  chatId: string,
  photoUrl: string,
  caption?: string
): Promise<TelegramApiResponse> {
  return callTelegramApi("sendPhoto", {
    chat_id: chatId,
    photo: photoUrl,
    caption,
  });
}

export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string
): Promise<TelegramApiResponse> {
  return callTelegramApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
  });
}

export async function editMessageText(
  chatId: string,
  messageId: number,
  text: string,
  options: EditMessageTextOptions = {}
): Promise<TelegramApiResponse> {
  return callTelegramApi("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    ...options,
  });
}

export function generateLinkCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LINK_CODE_LENGTH));
  let code = "";
  for (let i = 0; i < LINK_CODE_LENGTH; i++) {
    code += LINK_CODE_ALPHABET[bytes[i] % LINK_CODE_ALPHABET.length];
  }
  return code;
}

export async function setBotCommands(): Promise<TelegramApiResponse> {
  return callTelegramApi("setMyCommands", {
    commands: [
      { command: "bil", description: "Lihat senarai bil" },
      { command: "peringatan", description: "Lihat peringatan saya" },
      { command: "tambah_peringatan", description: "Tambah peringatan baru" },
      { command: "status", description: "Status semua" },
      { command: "stop", description: "Berhenti terima peringatan" },
    ],
  });
}
