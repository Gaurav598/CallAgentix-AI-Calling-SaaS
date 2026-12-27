import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { passwordHash, verifyPassword } from "../lib/server/auth";
import {
  assistantPayload,
  connectNumber,
  createOutboundCall,
  upsertAssistant,
  webhookAuthorized,
} from "../lib/server/provider";
import {
  escapeCsvCell,
  inCallingWindow,
  isUuid,
  isValidLanguage,
  isValidModel,
  isValidVoiceId,
  parseContactsCsv,
  parseIsoTimestamp,
  parseNullableCost,
  safeOutcome,
  toCsv,
} from "../lib/server/rules";
import { buildAssistantSystemPrompt } from "../lib/prompt";
import { query } from "../lib/server/db";
import { POST as webhook } from "../app/api/webhooks/vapi/route";

test("passwords are salted and verified", () => {
  const a = passwordHash("a strong password");
  const b = passwordHash("a strong password");
  assert.notEqual(a, b);
  assert.equal(verifyPassword("a strong password", a), true);
  assert.equal(verifyPassword("wrong", a), false);
});

test("calling windows enforce weekday and local hour", () => {
  assert.equal(
    inCallingWindow(new Date("2026-10-12T05:00:00Z"), "Asia/Kolkata", 9, 18),
    true,
  );
  assert.equal(
    inCallingWindow(new Date("2026-10-11T05:00:00Z"), "Asia/Kolkata", 9, 18),
    false,
  );
  assert.equal(
    inCallingWindow(new Date("2026-10-12T14:00:00Z"), "Asia/Kolkata", 9, 18),
    false,
  );
});

test("validation helpers reject malformed values safely", () => {
  assert.equal(isUuid(randomUUID()), true);
  assert.equal(isUuid("not-a-uuid"), false);
  assert.equal(parseNullableCost(null), null);
  assert.equal(parseNullableCost(""), null);
  assert.equal(parseNullableCost(undefined), null);
  assert.equal(parseNullableCost(-5), null);
  assert.equal(parseNullableCost(0), 0);
  assert.equal(parseNullableCost(0.42), 0.42);
  assert.equal(parseIsoTimestamp("not-a-date"), null);
  assert.equal(parseIsoTimestamp(""), null);
  assert.ok(parseIsoTimestamp("2026-10-12T05:00:00Z"));
  assert.equal(isValidVoiceId("Rohan"), true);
  assert.equal(isValidVoiceId("invalid"), false);
  assert.equal(isValidModel("gpt-4o-mini"), true);
  assert.equal(isValidModel("unknown"), false);
  assert.equal(isValidLanguage("en-hi"), true);
  assert.equal(isValidLanguage("xx"), false);
});

test("CSV parsing validates consent rows and escapes formula injection", () => {
  const parsed = parseContactsCsv(
    [
      "name,phone,consent_source",
      '"Riya, Sharma",+919876543210,Website form 2026-10-12',
      "Bad Row,12345,Form",
      "Arjun Mehta,+14155550199,",
    ].join("\n"),
  );
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].name, "Riya, Sharma");
  assert.equal(parsed.errors.length, 2);

  assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(escapeCsvCell("plain"), "plain");
  assert.equal(escapeCsvCell("a,b"), '"a,b"');
  const csv = toCsv(["a", "b"], [["=SUM(A1)", "hello"]]);
  assert.match(csv, /'=SUM\(A1\)/);
});

test("assistant prompt uses supplied company knowledge, language and avoids false bookings", () => {
  const built = buildAssistantSystemPrompt({
    company: "Example Co",
    instructions: "Only answer product questions",
    faqs: [{ question: "Hours?", answer: "9 to 5", category: "hours" }],
    kind: "sales",
    language: "en-hi",
  });
  assert.match(built, /English & Hindi/);
  assert.match(built, /\[HOURS\] Q: Hours\?\nA: 9 to 5/);

  const payload = assistantPayload({
    company: "Example Co",
    instructions: "Only answer product questions",
    faqs: [{ question: "Hours?", answer: "9 to 5" }],
    greeting: "Hello",
    kind: "sales",
    recording: false,
    voiceId: "Rohan",
    model: "gpt-4o",
    language: "hi",
    maxDurationSeconds: 600,
  });
  const prompt = payload.model.messages[0].content;
  assert.match(prompt, /Example Co/);
  assert.match(prompt, /Preferred language: Hindi/);
  assert.match(prompt, /Q: Hours\?\nA: 9 to 5/);
  assert.match(prompt, /never invent an appointment/);
  assert.equal(payload.voice.voiceId, "Rohan");
  assert.equal(payload.model.model, "gpt-4o");
  assert.equal(payload.maxDurationSeconds, 600);
  assert.equal(payload.artifactPlan.recordingEnabled, false);

  const withRecording = assistantPayload({
    company: "Example Co",
    instructions: "Only answer product questions",
    faqs: [],
    greeting: "Hello",
    kind: "support",
    recording: true,
  });
  assert.equal(
    withRecording.compliancePlan?.recordingConsentPlan.type,
    "stay-on-line",
  );
  assert.equal(safeOutcome("appointment_booked"), null);
});

test("webhook token rejects unauthorized requests", () => {
  process.env.VAPI_WEBHOOK_TOKEN = "test-secret";
  assert.equal(webhookAuthorized("Bearer test-secret"), true);
  assert.equal(webhookAuthorized("Bearer wrong"), false);
  assert.equal(webhookAuthorized(null), false);
});

test("Vapi adapter uses saved assistant, authenticated webhook and outbound call contract", async () => {
  const originalFetch = globalThis.fetch;
  const previous = Object.fromEntries(
    [
      "PROVIDER_MODE",
      "VAPI_API_KEY",
      "APP_BASE_URL",
      "VAPI_WEBHOOK_CREDENTIAL_ID",
      "VAPI_WEBHOOK_TOKEN",
    ].map((key) => [key, process.env[key]]),
  );
  const numberId = randomUUID();
  const assistantId = randomUUID();
  const requests: {
    path: string;
    method: string;
    body: Record<string, unknown>;
  }[] = [];
  process.env.PROVIDER_MODE = "vapi";
  process.env.VAPI_API_KEY = "test-private-key";
  process.env.APP_BASE_URL = "https://callagentix.example";
  process.env.VAPI_WEBHOOK_CREDENTIAL_ID = randomUUID();
  process.env.VAPI_WEBHOOK_TOKEN = "a".repeat(40);
  globalThis.fetch = async (input, init) => {
    const path = new URL(String(input)).pathname;
    const method = init?.method || "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    requests.push({ path, method, body });
    assert.equal(
      new Headers(init?.headers).get("authorization"),
      "Bearer test-private-key",
    );
    const result =
      method === "GET"
        ? { number: "+14155550123", provider: "twilio" }
        : path === "/call"
          ? { id: randomUUID() }
          : { id: assistantId };
    return new Response(JSON.stringify(result), {
      status: method === "POST" ? 201 : 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const saved = await upsertAssistant(null, {
      company: "Example Co",
      instructions: "Answer briefly",
      faqs: [],
      greeting: "Hello",
      kind: "support",
      recording: false,
    });
    assert.equal(saved, assistantId);
    assert.equal(
      (requests[0].body.server as Record<string, unknown>).url,
      "https://callagentix.example/api/webhooks/vapi",
    );
    assert.equal(
      (requests[0].body.server as Record<string, unknown>).credentialId,
      process.env.VAPI_WEBHOOK_CREDENTIAL_ID,
    );
    const capability = await connectNumber(
      numberId,
      "+14155550123",
      assistantId,
    );
    assert.equal(capability.outboundEnabled, true);
    assert.equal(requests[2].path, `/phone-number/${numberId}`);
    assert.equal(requests[2].body.assistantId, assistantId);
    const callId = await createOutboundCall(
      assistantId,
      numberId,
      "+14155550999",
    );
    assert.ok(callId);
    assert.equal(requests[3].path, "/call");
    assert.deepEqual(requests[3].body, {
      assistantId,
      phoneNumberId: numberId,
      customer: { number: "+14155550999" },
    });
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test(
  "authenticated inbound webhook persists real call status and transcript idempotently without zeroing null cost",
  { skip: !process.env.DATABASE_URL },
  async () => {
    process.env.VAPI_WEBHOOK_TOKEN = "test-secret";
    const orgId = randomUUID();
    const numberId = randomUUID();
    const providerNumberId = randomUUID();
    const providerCallId = randomUUID();
    await query(
      "INSERT INTO organizations(id,name) VALUES($1,'Test company')",
      [orgId],
    );
    await query("INSERT INTO organization_settings(org_id) VALUES($1)", [
      orgId,
    ]);
    await query(
      "INSERT INTO phone_numbers(id,org_id,number,provider_id,inbound_enabled) VALUES($1,$2,'+14155550123',$3,true)",
      [numberId, orgId, providerNumberId],
    );
    const send = (message: object, token = "test-secret") =>
      webhook(
        new NextRequest("http://localhost:3000/api/webhooks/vapi", {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({ message }),
        }),
      );
    try {
      const invalid = await send(
        {
          type: "status-update",
          call: { id: providerCallId },
          status: "ringing",
        },
        "wrong",
      );
      assert.equal(invalid.status, 401);
      const base = {
        id: providerCallId,
        type: "inboundPhoneCall",
        phoneNumberId: providerNumberId,
        customer: { number: "+14155550999" },
      };
      assert.equal(
        (
          await send({
            type: "status-update",
            call: base,
            status: "in-progress",
          })
        ).status,
        200,
      );
      const report = {
        type: "end-of-call-report",
        call: base,
        endedReason: "customer-ended-call",
        artifact: { transcript: "Customer: Need support" },
        cost: 0.12,
      };
      assert.equal((await send(report)).status, 200);
      const duplicate = await send(report);
      assert.equal((await duplicate.json()).duplicate, true);

      // Sending a follow-up event with null cost must NOT overwrite 0.12 with 0
      const nullCostUpdate = {
        type: "end-of-call-report",
        call: base,
        endedReason: "customer-ended-call",
        cost: null,
        startedAt: "not-a-valid-timestamp",
      };
      assert.equal((await send(nullCostUpdate)).status, 200);

      const result = await query<{
        org_id: string;
        status: string;
        transcript: string;
        cost: string;
        outcome: string | null;
      }>(
        "SELECT org_id,status,transcript,cost,outcome FROM calls WHERE provider_call_id=$1",
        [providerCallId],
      );
      assert.equal(result.rows[0].org_id, orgId);
      assert.equal(result.rows[0].status, "ended");
      assert.equal(result.rows[0].transcript, "Customer: Need support");
      assert.equal(Number(result.rows[0].cost), 0.12);
      assert.equal(result.rows[0].outcome, null);
    } finally {
      await query("DELETE FROM webhook_events WHERE provider_call_id=$1", [
        providerCallId,
      ]);
      await query("DELETE FROM organizations WHERE id=$1", [orgId]);
    }
  },
);
