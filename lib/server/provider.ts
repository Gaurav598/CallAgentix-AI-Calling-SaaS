import { createHash, timingSafeEqual } from "node:crypto";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { buildAssistantSystemPrompt } from "../prompt";

export const providerMode = () =>
  process.env.PROVIDER_MODE === "vapi" ? "vapi" : "mock";

export const recordingReady = () =>
  process.env.VAPI_RECORDING_CONSENT_CONFIGURED === "true" &&
  Boolean(process.env.S3_BUCKET && process.env.S3_REGION);

export const storageConfigured = () =>
  Boolean(process.env.S3_BUCKET && process.env.S3_REGION);

export class ProviderError extends Error {}

async function vapi(path: string, method = "GET", body?: unknown) {
  if (!process.env.VAPI_API_KEY)
    throw new ProviderError("VAPI_API_KEY is missing");
  const response = await fetch(`https://api.vapi.ai${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.VAPI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new ProviderError(
      `Vapi ${method} ${path} failed (${response.status})`,
    );
  return response.json();
}

export type AgentConfig = {
  company: string;
  instructions: string;
  faqs: { question: string; answer: string; category?: string }[];
  greeting: string;
  kind: "support" | "sales";
  recording: boolean;
  voiceId?: string;
  model?: string;
  language?: string;
  maxDurationSeconds?: number;
};

export function assistantPayload(input: AgentConfig) {
  const voiceId = input.voiceId || process.env.VAPI_VOICE_ID || "Elliot";
  const modelName = input.model || process.env.VAPI_MODEL || "gpt-4o-mini";
  const maxDurationSeconds = Math.min(
    Math.max(input.maxDurationSeconds ?? 900, 60),
    3600,
  );
  const credentialId = process.env.VAPI_WEBHOOK_CREDENTIAL_ID;

  return {
    name: `${input.company.slice(0, 24)} ${input.kind}`.slice(0, 40),
    firstMessage: input.greeting,
    model: {
      provider: "openai",
      model: modelName,
      messages: [
        {
          role: "system",
          content: buildAssistantSystemPrompt({
            company: input.company,
            instructions: input.instructions,
            faqs: input.faqs,
            kind: input.kind,
            language: input.language,
          }),
        },
      ],
    },
    voice: { provider: "vapi", voiceId },
    server: {
      url: new URL(
        "/api/webhooks/vapi",
        process.env.APP_BASE_URL || "http://localhost:3000",
      ).toString(),
      ...(credentialId ? { credentialId } : {}),
    },
    serverMessages: ["status-update", "end-of-call-report"],
    artifactPlan: {
      recordingEnabled: input.recording,
      loggingEnabled: true,
      transcriptPlan: { enabled: true },
    },
    ...(input.recording
      ? {
          compliancePlan: {
            recordingConsentPlan: {
              type: "stay-on-line",
              message:
                "For quality purposes, this call may be recorded. Please stay on the line if you agree, or hang up if you do not consent.",
              voice: {
                provider: "vapi",
                version: 2,
                voiceId,
              },
              waitSeconds: 3,
            },
          },
        }
      : {}),
    maxDurationSeconds,
  };
}

export async function upsertAssistant(
  existingId: string | null,
  input: AgentConfig,
) {
  if (providerMode() === "mock") return null;
  if (
    !process.env.APP_BASE_URL?.startsWith("https://") ||
    !process.env.VAPI_WEBHOOK_CREDENTIAL_ID ||
    !process.env.VAPI_WEBHOOK_TOKEN ||
    process.env.VAPI_WEBHOOK_TOKEN.length < 32
  )
    throw new ProviderError(
      "HTTPS APP_BASE_URL, VAPI_WEBHOOK_CREDENTIAL_ID and a 32+ character VAPI_WEBHOOK_TOKEN are required",
    );
  const result = await vapi(
    existingId ? `/assistant/${existingId}` : "/assistant",
    existingId ? "PATCH" : "POST",
    assistantPayload(input),
  );
  return String(result.id);
}

export async function connectNumber(
  providerId: string,
  number: string,
  assistantId: string,
) {
  if (providerMode() === "mock") return { outboundEnabled: false };
  const current = await vapi(`/phone-number/${providerId}`);
  if (current.number !== number)
    throw new ProviderError(
      "Vapi number does not match the supplied E.164 number",
    );
  await vapi(`/phone-number/${providerId}`, "PATCH", { assistantId });
  return {
    outboundEnabled: [
      "twilio",
      "telnyx",
      "vonage",
      "byo-phone-number",
    ].includes(current.provider),
  };
}

export async function createOutboundCall(
  assistantId: string,
  phoneNumberId: string,
  customer: string,
) {
  if (providerMode() === "mock") return null;
  const result = await vapi("/call", "POST", {
    assistantId,
    phoneNumberId,
    customer: { number: customer },
  });
  if (!result.id) throw new ProviderError("Vapi did not return a call ID");
  return String(result.id);
}

export function webhookAuthorized(header: string | null) {
  const expected = process.env.VAPI_WEBHOOK_TOKEN;
  if (!expected || !header?.startsWith("Bearer ")) return false;
  const a = createHash("sha256").update(header.slice(7)).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function storage() {
  if (!process.env.S3_BUCKET || !process.env.S3_REGION) return null;
  return {
    bucket: process.env.S3_BUCKET,
    client: new S3Client({
      region: process.env.S3_REGION,
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    }),
  };
}

export async function storeRecording(
  orgId: string,
  callId: string,
  providerCallId: string,
) {
  const target = storage();
  if (!target || providerMode() === "mock" || !process.env.VAPI_API_KEY)
    return null;
  const response = await fetch(
    `https://api.vapi.ai/call/${encodeURIComponent(providerCallId)}/mono-recording`,
    {
      headers: { Authorization: `Bearer ${process.env.VAPI_API_KEY}` },
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!response.ok)
    throw new ProviderError(`Recording download failed (${response.status})`);
  const reader = response.body?.getReader();
  if (!reader) throw new ProviderError("Recording response was empty");
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 50_000_000) {
      await reader.cancel();
      throw new ProviderError("Recording exceeds 50 MB limit");
    }
    chunks.push(Buffer.from(value));
  }
  const bytes = Buffer.concat(chunks);
  const key = `${orgId}/${callId}.audio`;
  await target.client.send(
    new PutObjectCommand({
      Bucket: target.bucket,
      Key: key,
      Body: bytes,
      ContentType: response.headers.get("content-type") || "audio/mpeg",
      ServerSideEncryption: "AES256",
    }),
  );
  return key;
}

export async function readRecording(key: string, range?: string | null) {
  const target = storage();
  if (!target) throw new ProviderError("Recording storage is not configured");
  const result = await target.client.send(
    new GetObjectCommand({
      Bucket: target.bucket,
      Key: key,
      ...(range ? { Range: range } : {}),
    }),
  );
  return result;
}
