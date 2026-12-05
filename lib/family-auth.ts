// Signed-token auth for the family gate. HMAC-SHA256 via Web Crypto so the
// same helpers run in Node API routes and the edge-runtime proxy.
//
// Token format: "<subject>:<issued-at-ms>:<hex-hmac>".
// A raw "granted"-style value set from devtools fails the signature check.

export const FAMILY_COOKIE_NAME = "family_auth";
export const MUM_COOKIE_NAME = "mum_device";
export const FAMILY_COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // seconds, matches token lifetime
export const FAMILY_GATED_PATHS = [
  "/dashboard",
  "/connect",
  "/add",
  "/family-reminders",
];

const TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type FamilyTokenPayload = { memberId: string };

function getSecret(): Uint8Array<ArrayBuffer> | null {
  const secret = process.env.FAMILY_AUTH_SECRET;
  if (!secret || secret.length < 16) return null;
  return new TextEncoder().encode(secret);
}

async function hmac(
  payload: string,
  secret: Uint8Array<ArrayBuffer>
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signToken(subject: string): Promise<string | null> {
  const secret = getSecret();
  if (!secret) return null;
  const payload = `${subject}:${Date.now()}`;
  return `${payload}:${await hmac(payload, secret)}`;
}

async function verifyToken(
  token: string
): Promise<{ subject: string; issuedAt: number } | null> {
  const parts = token.split(":");
  if (parts.length !== 3) return null;
  const [subject, timestamp, signature] = parts;
  if (subject === "" || !/^[0-9]+$/.test(timestamp)) return null;

  const secret = getSecret();
  if (!secret) return null;

  try {
    const expected = await hmac(`${subject}:${timestamp}`, secret);
    if (!safeEqualHex(signature, expected)) return null;
  } catch {
    return null;
  }

  const issuedAt = parseInt(timestamp, 10);
  const age = Date.now() - issuedAt;
  if (age < 0 || age > TOKEN_MAX_AGE_MS) return null;

  return { subject, issuedAt };
}

export async function signFamilyToken(
  memberId: string
): Promise<string | null> {
  return signToken(memberId);
}

export async function verifyFamilyToken(
  token: string
): Promise<FamilyTokenPayload | null> {
  const result = await verifyToken(token);
  return result ? { memberId: result.subject } : null;
}

// Mum's pages have no login by design (PRODUCT.md); her browser instead holds
// a signed device cookie issued by the proxy on page loads, so her API calls
// pass verification while raw unauthenticated requests do not.
export async function signMumToken(): Promise<string | null> {
  return signToken("mum");
}

export async function verifyMumToken(token: string): Promise<boolean> {
  const result = await verifyToken(token);
  return result !== null && result.subject === "mum";
}
