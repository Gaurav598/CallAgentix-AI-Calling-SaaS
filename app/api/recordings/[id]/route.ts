import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { readRecording } from "@/lib/server/provider";
import { isUuid } from "@/lib/server/rules";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await currentUser();
  if (!user)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!isUuid(id))
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });

  let found: {
    rows: { recording_key: string | null }[];
    rowCount: number | null;
  };
  try {
    found = await query<{ recording_key: string | null }>(
      "SELECT recording_key FROM calls WHERE id=$1 AND org_id=$2",
      [id, user.org_id],
    );
  } catch {
    return NextResponse.json(
      { error: "Database unavailable" },
      { status: 503 },
    );
  }
  if (!found.rowCount || !found.rows[0].recording_key)
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });

  try {
    const range = request.headers.get("range");
    const object = await readRecording(found.rows[0].recording_key, range);
    if (!object.Body)
      return NextResponse.json(
        { error: "Recording unavailable" },
        { status: 503 },
      );

    const headers: Record<string, string> = {
      "Content-Type": object.ContentType || "audio/mpeg",
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
      "Content-Disposition": `inline; filename="call-${id}.audio"`,
    };
    if (object.ContentLength !== undefined) {
      headers["Content-Length"] = String(object.ContentLength);
    }
    if (object.ContentRange) {
      headers["Content-Range"] = object.ContentRange;
    }

    return new NextResponse(
      object.Body.transformToWebStream() as ReadableStream,
      {
        status: object.ContentRange ? 206 : 200,
        headers,
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Recording unavailable" },
      { status: 503 },
    );
  }
}
