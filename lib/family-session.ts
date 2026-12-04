import { cookies } from "next/headers";
import {
  FAMILY_COOKIE_NAME,
  FAMILY_COOKIE_VALUE,
} from "@/lib/family-auth";

export async function hasFamilyAccess(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore.get(FAMILY_COOKIE_NAME)?.value === FAMILY_COOKIE_VALUE;
}
