export const MEMBER_ID_STORAGE_KEY = "ingat_ingat_member_id";

export type SessionMember = {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  telegram_chat_id: string | null;
  link_code: string;
};
