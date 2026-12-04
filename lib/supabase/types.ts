export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      family_members: {
        Row: {
          id: string;
          name: string;
          role: string;
          telegram_chat_id: string | null;
          link_code: string;
          password: string | null;
          phone: string | null;
          language: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          role: string;
          telegram_chat_id?: string | null;
          link_code: string;
          password?: string | null;
          phone?: string | null;
          language?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          role?: string;
          telegram_chat_id?: string | null;
          link_code?: string;
          password?: string | null;
          phone?: string | null;
          language?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      items: {
        Row: {
          id: string;
          title: string;
          category: string;
          amount: number | null;
          due_date: string | null;
          recurrence: string | null;
          status: string;
          source_image_url: string | null;
          ai_explanation: Json | null;
          confidence: string | null;
          created_by: string | null;
          paid_by: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          category: string;
          amount?: number | null;
          due_date?: string | null;
          recurrence?: string | null;
          status?: string;
          source_image_url?: string | null;
          ai_explanation?: Json | null;
          confidence?: string | null;
          created_by?: string | null;
          paid_by?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          category?: string;
          amount?: number | null;
          due_date?: string | null;
          recurrence?: string | null;
          status?: string;
          source_image_url?: string | null;
          ai_explanation?: Json | null;
          confidence?: string | null;
          created_by?: string | null;
          paid_by?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "items_created_by_fkey";
            columns: ["created_by"];
            referencedRelation: "family_members";
            referencedColumns: ["id"];
          },
        ];
      };
      reminders_sent: {
        Row: {
          id: string;
          item_id: string | null;
          member_id: string | null;
          reminder_type: string;
          sent_at: string;
        };
        Insert: {
          id?: string;
          item_id?: string | null;
          member_id?: string | null;
          reminder_type: string;
          sent_at?: string;
        };
        Update: {
          id?: string;
          item_id?: string | null;
          member_id?: string | null;
          reminder_type?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reminders_sent_item_id_fkey";
            columns: ["item_id"];
            referencedRelation: "items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reminders_sent_member_id_fkey";
            columns: ["member_id"];
            referencedRelation: "family_members";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
  };
};

export type FamilyMember =
  Database["public"]["Tables"]["family_members"]["Row"];
export type Item = Database["public"]["Tables"]["items"]["Row"];
export type ReminderSent =
  Database["public"]["Tables"]["reminders_sent"]["Row"];

export type MemberRole = "mum" | "family" | "anak";
export type ItemCategory =
  | "bil_utiliti"
  | "rumah"
  | "kereta"
  | "duit_kutu"
  | "derma"
  | "lain-lain";
export type ItemStatus = "belum_bayar" | "sudah_bayar" | "lewat";
export type ItemConfidence = "tinggi" | "sederhana" | "rendah";
export type ReminderType = "3_hari_sebelum" | "hari_ini" | "lewat";
