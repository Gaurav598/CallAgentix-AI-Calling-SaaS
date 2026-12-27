import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { query } from "./db";

const COOKIE = "callagentix_session";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, digest] = stored.split(":");
  if (!salt || !digest || digest.length !== 128) return false;
  return timingSafeEqual(
    scryptSync(password, salt, 64),
    Buffer.from(digest, "hex"),
  );
}

export async function pruneExpiredAuthRecords() {
  try {
    await Promise.all([
      query("DELETE FROM sessions WHERE expires_at <= now()"),
      query(
        "DELETE FROM login_attempts WHERE attempted_at <= now() - interval '1 hour'",
      ),
    ]);
  } catch {
    // Non-fatal opportunistic cleanup
  }
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await query(
    "INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '30 days')",
    [userId, hash(token)],
  );
  const baseUrl = process.env.APP_BASE_URL || "";
  const isLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(
    baseUrl,
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !isLocalHttp,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 86400,
  });
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const result = await query<{
    id: string;
    org_id: string;
    name: string;
    email: string;
  }>(
    "SELECT u.id,u.org_id,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",
    [hash(token)],
  );
  return result.rows[0] ?? null;
}

export async function clearSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token)
    await query("DELETE FROM sessions WHERE token_hash=$1", [hash(token)]);
  (await cookies()).delete(COOKIE);
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return (
      new URL(origin).origin ===
      new URL(process.env.APP_BASE_URL || request.url).origin
    );
  } catch {
    return false;
  }
}
