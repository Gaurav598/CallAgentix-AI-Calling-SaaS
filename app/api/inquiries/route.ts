import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";

export const runtime = "nodejs";

const text = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 },
    );
  }

  try {
    const input = (await req.json()) as Record<string, unknown>;
    // Honeypot field: pretend success for bots without storing anything
    if (text(input.website, 200)) {
      return NextResponse.json({ saved: false, preview: true }, { status: 200 });
    }

    const name = text(input.name, 120);
    const email = text(input.email, 254).toLowerCase();
    const company = text(input.company, 120);
    const useCase = text(input.useCase, 120) || "Outbound sales campaigns";
    const message = text(input.message, 1500);

    if (!name || !company || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json(
        { error: "Name, valid work email, and company are required." },
        { status: 400 },
      );
    }

    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ saved: false, preview: true });
    }

    try {
      const recent = await query<{ count: number }>(
        "SELECT count(*)::int AS count FROM demo_inquiries WHERE email=$1 AND created_at > now() - interval '1 hour'",
        [email],
      );
      if (recent.rows[0].count >= 5) {
        return NextResponse.json(
          { error: "Too many requests from this email. Try again later." },
          { status: 429 },
        );
      }

      const created = await query<{ id: string }>(
        "INSERT INTO demo_inquiries(name,email,company,use_case,message) VALUES($1,$2,$3,$4,$5) RETURNING id",
        [name, email, company, useCase, message],
      );

      return NextResponse.json(
        { saved: true, id: created.rows[0].id },
        { status: 201 },
      );
    } catch {
      return NextResponse.json(
        {
          error:
            "Unable to save request right now. Please try again later or open the workspace directly.",
        },
        { status: 503 },
      );
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
