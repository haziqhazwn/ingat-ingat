import "server-only";
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export const ADMIN_CONFIG_ERROR_MESSAGE =
  "Konfigurasi pelayan tidak lengkap. Sila semak pembolehubah persekitaran Supabase.";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

export function createAdminClient(): SupabaseClient<Database> {
  return createSupabaseClient<Database>(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

export type AdminClientResult =
  | { client: SupabaseClient<Database>; error?: undefined }
  | { client?: undefined; error: NextResponse };

export function getAdminClient(): AdminClientResult {
  try {
    return { client: createAdminClient() };
  } catch (error) {
    console.error("Supabase admin client configuration error:", error);
    return {
      error: NextResponse.json(
        { error: ADMIN_CONFIG_ERROR_MESSAGE },
        { status: 500 }
      ),
    };
  }
}
