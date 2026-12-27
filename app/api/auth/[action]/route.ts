import { NextRequest, NextResponse } from "next/server";
import {
  clearSession,
  createSession,
  currentUser,
  passwordHash,
  pruneExpiredAuthRecords,
  sameOrigin,
  verifyPassword,
} from "@/lib/server/auth";
import { db, query } from "@/lib/server/db";

export const runtime = "nodejs";
const bad = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

const str = (value: unknown) => (typeof value === "string" ? value : "");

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
    if (action !== "register" && action !== "login") {
      return bad("Not found", 404);
    }

    const input = (await request.json()) as Record<string, unknown>;
    const email = str(input.email).trim().toLowerCase();
    const password = str(input.password);

    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
      return bad("Enter a valid email address");
    }
    if (password.length > 256) {
      return bad("Password must be 256 characters or fewer");
    }
    if (action === "register" && password.length < 12) {
      return bad("Password must be at least 12 characters");
    }
    if (action === "login" && password.length < 1) {
      return bad("Password is required");
    }

    await pruneExpiredAuthRecords();

    if (action === "register") {
      const company = str(input.company).trim();
      const name = str(input.name).trim();
      if (!company || !name || company.length > 120 || name.length > 120) {
        return bad("Name and company are required (max 120 characters)");
      }
      const client = await db().connect();
      let userId: string;
      let orgId: string;
      try {
        await client.query("BEGIN");
        const org = await client.query<{ id: string }>(
          "INSERT INTO organizations(name) VALUES($1) RETURNING id",
          [company],
        );
        orgId = org.rows[0].id;
        const user = await client.query<{ id: string }>(
          "INSERT INTO users(org_id,email,password_hash,name) VALUES($1,$2,$3,$4) RETURNING id",
          [orgId, email, passwordHash(password), name],
        );
        await client.query(
          "INSERT INTO organization_settings(org_id) VALUES($1)",
          [orgId],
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
      return NextResponse.json(
        { ok: true, user: { id: userId, org_id: orgId, name, email } },
        { status: 201 },
      );
    }

    const attempts = await query<{ count: number }>(
      "SELECT count(*)::int AS count FROM login_attempts WHERE email=$1 AND attempted_at>now()-interval '15 minutes'",
      [email],
    );
    if (attempts.rows[0].count >= 8) {
      return bad("Too many attempts. Try again later.", 429);
    }
    const found = await query<{
      id: string;
      org_id: string;
      name: string;
      email: string;
      password_hash: string;
    }>(
      "SELECT id,org_id,name,email,password_hash FROM users WHERE email=$1",
      [email],
    );
    const user = found.rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      await query("INSERT INTO login_attempts(email) VALUES($1)", [email]);
      return bad("Invalid credentials", 401);
    }
    await query("DELETE FROM login_attempts WHERE email=$1", [email]);
    await createSession(user.id);
    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        org_id: user.org_id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    if (error instanceof SyntaxError) return bad("Invalid JSON", 400);
    if ((error as { code?: string }).code === "23505")
      return bad("Email already registered", 409);
    return bad("Request failed", 500);
  }
}
