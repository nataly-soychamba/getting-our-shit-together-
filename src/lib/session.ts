/**
 * Shared-password session: a signed cookie "<expiresAtMs>.<hmac>".
 * Uses Web Crypto so it works in both the Proxy and Node runtimes.
 */
export const SESSION_COOKIE = "gost_session";
export const SESSION_DAYS = 90;

const encoder = new TextEncoder();

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return s;
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Buffer.from(sig).toString("base64url");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSessionToken(now = Date.now()): Promise<{ token: string; expires: Date }> {
  const expiresAt = now + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return { token: `${expiresAt}.${await hmac(String(expiresAt))}`, expires: new Date(expiresAt) };
}

export async function verifySessionToken(token: string | undefined, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < now) return false;
  return safeEqual(sig, await hmac(exp));
}

export async function passwordMatches(candidate: string): Promise<boolean> {
  const expected = process.env.APP_PASSWORD;
  if (!expected) throw new Error("APP_PASSWORD is not set");
  // Compare HMACs so the comparison is constant-time regardless of length.
  return safeEqual(await hmac(`pw:${candidate}`), await hmac(`pw:${expected}`));
}
