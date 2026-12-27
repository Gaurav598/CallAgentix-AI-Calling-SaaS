import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { readRecording } from "@/lib/server/provider";

export const runtime = "nodejs";
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await currentUser();
  if (!user)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  let found: { rows: { recording_key: string | null }[]; rowCount: number | null };
  try {
    found = await query<{ recording_key: string | null }>(
      "SELECT recording_key FROM calls WHERE id=$1 AND org_id=$2",
      [id, user.org_id],
    );
  } catch (error) {
    if ((error as { code?: string }).code === "22P02")
      return NextResponse.json({ error: "Recording not found" }, { status: 404 });
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }
  if (!found.rowCount || !found.rows[0].recording_key)
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  try {
    const object = await readRecording(found.rows[0].recording_key!);
    if (!object.Body)
      return NextResponse.json(
        { error: "Recording unavailable" },
        { status: 503 },
      );
    return new NextResponse(
      object.Body.transformToWebStream() as ReadableStream,
      {
        headers: {
          "Content-Type": object.ContentType || "audio/mpeg",
          "Cache-Control": "private, no-store",
          "Content-Disposition": `inline; filename="call-${id}.audio"`,
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Recording unavailable" },
      { status: 503 },
    );
  }
}
