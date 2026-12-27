import { NextResponse } from "next/server";
import { query } from "@/lib/server/db";
import { providerMode, recordingReady } from "@/lib/server/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({
      status: "ok",
      database: "not_configured",
      providerMode: providerMode(),
      recordingReady: recordingReady(),
      timestamp,
    });
  }

  try {
    await query("SELECT 1");
    return NextResponse.json({
      status: "ok",
      database: "connected",
      providerMode: providerMode(),
      recordingReady: recordingReady(),
      timestamp,
    });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unavailable",
        providerMode: providerMode(),
        recordingReady: recordingReady(),
        timestamp,
      },
      { status: 503 },
    );
  }
}
