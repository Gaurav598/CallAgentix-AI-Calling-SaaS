import { NextRequest, NextResponse } from "next/server";
import {
  createSession,
  currentUser,
  clearSession,
  passwordHash,
  verifyPassword,
  sameOrigin,
} from "@/lib/server/auth";
import { db, query } from "@/lib/server/db";

export const runtime = "nodejs";
const bad = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  if ((await params).action !== "me") return bad("Not found", 404);
  try {
    return NextResponse.json({ user: await currentUser() });
  } catch {
    return bad("Database unavailable", 503);
  }
}
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  if (!sameOrigin(request)) return bad("Invalid request origin", 403);
  try {
    const action = (await params).action;
    if (action === "logout") {
      await clearSession();
      return NextResponse.json({ ok: true });
    }
    const input = await request.json();
    const email = String(input.email || "")
      .trim()
      .toLowerCase();
    const password = String(input.password || "");
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      password.length < (action === "register" ? 12 : 1)
    )
      return bad("Valid email and password of at least 12 characters required");
    if (action === "register") {
      const company = String(input.company || "").trim();
      const name = String(input.name || "").trim();
      if (!company || !name || company.length > 120 || name.length > 120)
        return bad("Name and company are required");
      const client = await db().connect();
      let userId: string;
      try {
        await client.query("BEGIN");
        const org = await client.query(
          "INSERT INTO organizations(name) VALUES($1) RETURNING id",
          [company],
        );
        const user = await client.query(
          "INSERT INTO users(org_id,email,password_hash,name) VALUES($1,$2,$3,$4) RETURNING id",
          [org.rows[0].id, email, passwordHash(password), name],
        );
        await client.query(
          "INSERT INTO organization_settings(org_id) VALUES($1)",
          [org.rows[0].id],
        );
        await client.query("COMMIT");
        userId = user.rows[0].id;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      await createSession(userId);
      return NextResponse.json({ ok: true }, { status: 201 });
    }
    if (action === "login") {
      const attempts = await query<{ count: number }>(
        "SELECT count(*)::int AS count FROM login_attempts WHERE email=$1 AND attempted_at>now()-interval '15 minutes'",
        [email],
      );
      if (attempts.rows[0].count >= 8)
        return bad("Too many attempts. Try again later.", 429);
      const found = await query<{ id: string; password_hash: string }>(
        "SELECT id,password_hash FROM users WHERE email=$1",
        [email],
      );
      const user = found.rows[0];
      if (!user || !verifyPassword(password, user.password_hash)) {
        await query("INSERT INTO login_attempts(email) VALUES($1)", [email]);
        return bad("Invalid credentials", 401);
      }
      await query("DELETE FROM login_attempts WHERE email=$1", [email]);
      await createSession(user.id);
      return NextResponse.json({ ok: true });
    }
    return bad("Not found", 404);
  } catch (error) {
    if (error instanceof SyntaxError) return bad("Invalid JSON", 400);
    if ((error as { code?: string }).code === "23505")
      return bad("Email already registered", 409);
    return bad("Request failed", 500);
  }
}
