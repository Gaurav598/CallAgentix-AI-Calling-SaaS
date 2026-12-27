import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/server/db";
import { storeRecording, webhookAuthorized } from "@/lib/server/provider";
import { parseIsoTimestamp, parseNullableCost } from "@/lib/server/rules";

export const runtime = "nodejs";
type RecordValue = Record<string, unknown>;
const object = (x: unknown): RecordValue =>
  x && typeof x === "object" && !Array.isArray(x) ? (x as RecordValue) : {};
const value = (x: unknown) => (typeof x === "string" ? x : null);
const transcriptText = (x: unknown) =>
  typeof x === "string"
    ? x
    : Array.isArray(x)
      ? x
          .map((turn) => {
            const t = object(turn);
            return `${value(t.role) || "speaker"}: ${value(t.message) || ""}`;
          })
          .join("\n")
      : null;

export async function POST(request: NextRequest) {
  if (!webhookAuthorized(request.headers.get("authorization")))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = await request.text();
  if (raw.length > 1_000_000)
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  let message: RecordValue;
  try {
    message = object(JSON.parse(raw).message);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const type = value(message.type);
  if (type !== "status-update" && type !== "end-of-call-report")
    return NextResponse.json({ received: true });
  const providerCall = object(message.call);
  const providerCallId = value(providerCall.id);
  if (!providerCallId)
    return NextResponse.json({ error: "Missing call ID" }, { status: 400 });

  const fingerprint = createHash("sha256").update(raw).digest("hex");

  let call = await query<{
    id: string;
    org_id: string;
    recording_key: string | null;
  }>("SELECT id,org_id,recording_key FROM calls WHERE provider_call_id=$1", [
    providerCallId,
  ]);
  if (!call.rowCount) {
    const phoneNumberId =
      value(providerCall.phoneNumberId) ||
      value(object(providerCall.phoneNumber).id);
    const direction = value(providerCall.type)
      ?.toLowerCase()
      .includes("inbound")
      ? "inbound"
      : null;
    if (phoneNumberId && direction) {
      const number = await query<{ id: string; org_id: string }>(
        "SELECT id,org_id FROM phone_numbers WHERE provider_id=$1 AND inbound_enabled=true",
        [phoneNumberId],
      );
      if (number.rowCount) {
        call = await query<{
          id: string;
          org_id: string;
          recording_key: string | null;
        }>(
          "INSERT INTO calls(org_id,number_id,provider_call_id,direction,customer_number,status) VALUES($1,$2,$3,'inbound',$4,'queued') ON CONFLICT(provider_call_id) DO UPDATE SET provider_call_id=excluded.provider_call_id RETURNING id,org_id,recording_key",
          [
            number.rows[0].org_id,
            number.rows[0].id,
            providerCallId,
            value(object(providerCall.customer).number),
          ],
        );
      }
    }
  }
  if (!call.rowCount)
    return NextResponse.json({ error: "Unknown call" }, { status: 404 });

  // Atomic idempotency claim after confirming the call exists
  const claim = await query(
    "INSERT INTO webhook_events(provider_call_id,event_type,fingerprint) VALUES($1,$2,$3) ON CONFLICT(fingerprint) DO NOTHING RETURNING id",
    [providerCallId, type, fingerprint],
  );
  if (!claim.rowCount)
    return NextResponse.json({ received: true, duplicate: true });

  const local = call.rows[0];
  try {
    if (type === "status-update") {
      const status = value(message.status);
      if (
        [
          "scheduled",
          "queued",
          "ringing",
          "in-progress",
          "forwarding",
          "ended",
        ].includes(status || "")
      ) {
        await query(
          "UPDATE calls SET status=CASE WHEN status='ended' THEN status ELSE $1 END,started_at=CASE WHEN $1='in-progress' THEN coalesce(started_at,now()) ELSE started_at END,ended_at=CASE WHEN $1='ended' THEN coalesce(ended_at,now()) ELSE ended_at END WHERE id=$2",
          [status, local.id],
        );
      }
    } else {
      const artifact = object(message.artifact);
      const transcript =
        transcriptText(artifact.transcript) ||
        transcriptText(message.transcript) ||
        transcriptText(providerCall.transcript);
      const analysis = object(message.analysis);
      const summary =
        value(analysis.summary) || value(object(providerCall.analysis).summary);
      const cost =
        parseNullableCost(message.cost) ?? parseNullableCost(providerCall.cost);
      await query(
        "UPDATE calls SET status='ended',ended_reason=$1,transcript=coalesce($2,transcript),summary=coalesce($3,summary),cost=CASE WHEN $4::numeric IS NULL THEN cost ELSE $4::numeric END,started_at=coalesce(started_at,$5::timestamptz),ended_at=coalesce($6::timestamptz,now()) WHERE id=$7",
        [
          value(message.endedReason) || value(providerCall.endedReason),
          transcript,
          summary,
          cost,
          parseIsoTimestamp(message.startedAt) ||
            parseIsoTimestamp(providerCall.startedAt),
          parseIsoTimestamp(message.endedAt) ||
            parseIsoTimestamp(providerCall.endedAt),
          local.id,
        ],
      );
      const config = await query<{ recording_enabled: boolean }>(
        "SELECT recording_enabled FROM organization_settings WHERE org_id=$1",
        [local.org_id],
      );
      const consent = object(object(message.compliance).recordingConsent);
      const consentGrantedAt = parseIsoTimestamp(consent.grantedAt);
      if (consentGrantedAt)
        await query("UPDATE calls SET recording_consented_at=$1 WHERE id=$2", [
          consentGrantedAt,
          local.id,
        ]);
      if (
        config.rows[0]?.recording_enabled &&
        consentGrantedAt &&
        !local.recording_key
      ) {
        try {
          const key = await storeRecording(
            local.org_id,
            local.id,
            providerCallId,
          );
          if (key)
            await query(
              "UPDATE calls SET recording_key=$1,recording_error=NULL WHERE id=$2",
              [key, local.id],
            );
        } catch (error) {
          await query("UPDATE calls SET recording_error=$1 WHERE id=$2", [
            String(error).slice(0, 300),
            local.id,
          ]);
        }
      }
    }
  } catch (error) {
    // Release fingerprint so provider can retry a failed mutation
    await query("DELETE FROM webhook_events WHERE fingerprint=$1", [
      fingerprint,
    ]);
    throw error;
  }
  return NextResponse.json({ received: true });
}
