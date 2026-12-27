import { NextRequest, NextResponse } from "next/server";
import { currentUser, sameOrigin } from "@/lib/server/auth";
import { db, query } from "@/lib/server/db";
import {
  connectNumber,
  createOutboundCall,
  ProviderError,
  providerMode,
  storeRecording,
  upsertAssistant,
} from "@/lib/server/provider";
import { E164, inCallingWindow, safeOutcome } from "@/lib/server/rules";

export const runtime = "nodejs";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status });
const fail = (error: string, status = 400) => json({ error }, status);
type Context = { params: Promise<{ path: string[] }> };
const body = async (req: NextRequest) =>
  req.json() as Promise<Record<string, unknown>>;
const string = (value: unknown, max = 5000) =>
  String(value ?? "")
    .trim()
    .slice(0, max);

export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const user = await currentUser();
    if (!user) return fail("Sign in required", 401);
    const p = (await params).path.join("/");
    if (p === "bootstrap") {
      const org = user.org_id;
      const [
        company,
        settings,
        faqs,
        numbers,
        contacts,
        campaigns,
        calls,
        leads,
        callbacks,
        handoffs,
        analytics,
      ] = await Promise.all([
        query("SELECT id,name,timezone FROM organizations WHERE id=$1", [org]),
        query(
          "SELECT instructions,support_greeting,sales_greeting,allowed_start,allowed_end,recording_enabled,support_assistant_id,sales_assistant_id FROM organization_settings WHERE org_id=$1",
          [org],
        ),
        query(
          "SELECT id,question,answer FROM faqs WHERE org_id=$1 ORDER BY created_at DESC",
          [org],
        ),
        query(
          "SELECT id,number,provider_id,label,inbound_enabled,outbound_enabled FROM phone_numbers WHERE org_id=$1 ORDER BY created_at DESC",
          [org],
        ),
        query(
          "SELECT id,name,phone,consent_at,consent_source,opted_out_at FROM contacts WHERE org_id=$1 ORDER BY created_at DESC",
          [org],
        ),
        query(
          "SELECT c.id,c.name,c.status,c.number_id,count(cc.contact_id)::int AS contacts FROM campaigns c LEFT JOIN campaign_contacts cc ON cc.campaign_id=c.id WHERE c.org_id=$1 GROUP BY c.id ORDER BY c.created_at DESC",
          [org],
        ),
        query(
          "SELECT id,provider_call_id,direction,customer_number,status,ended_reason,transcript,summary,outcome,cost,recording_key,recording_error,created_at,started_at,ended_at FROM calls WHERE org_id=$1 ORDER BY created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT * FROM leads WHERE org_id=$1 ORDER BY created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT * FROM callbacks WHERE org_id=$1 ORDER BY created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT * FROM handoffs WHERE org_id=$1 ORDER BY created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT count(*)::int AS total,count(*) FILTER (WHERE status='ended')::int AS ended,coalesce(sum(cost),0)::numeric AS cost,round(coalesce(sum(extract(epoch FROM ended_at-started_at)),0)/60,1) AS minutes,count(*) FILTER (WHERE direction='inbound')::int AS inbound FROM calls WHERE org_id=$1",
          [org],
        ),
      ]);
      return json({
        user,
        company: company.rows[0],
        settings: settings.rows[0],
        faqs: faqs.rows,
        numbers: numbers.rows,
        contacts: contacts.rows,
        campaigns: campaigns.rows,
        calls: calls.rows,
        leads: leads.rows,
        callbacks: callbacks.rows,
        handoffs: handoffs.rows,
        analytics: analytics.rows[0],
        providerMode: providerMode(),
      });
    }
    return fail("Not found", 404);
  } catch {
    return fail("Database unavailable", 503);
  }
}

export async function POST(req: NextRequest, { params }: Context) {
  if (!sameOrigin(req)) return fail("Invalid request origin", 403);
  try {
    const user = await currentUser();
    if (!user) return fail("Sign in required", 401);
    const org = user.org_id;
    const p = (await params).path.join("/");
    const input = await body(req);
    if (p === "settings") {
      const name = string(input.company, 120),
        instructions = string(input.instructions, 12000);
      const support = string(input.supportGreeting, 500),
        sales = string(input.salesGreeting, 500);
      const timezone = string(input.timezone, 100);
      const start = Number(input.allowedStart),
        end = Number(input.allowedEnd);
      if (
        !name ||
        !support ||
        !sales ||
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end > 24 ||
        end <= start
      )
        return fail("Invalid settings");
      try {
        new Intl.DateTimeFormat("en", { timeZone: timezone });
      } catch {
        return fail("Invalid timezone");
      }
      if (
        input.recordingEnabled === true &&
        (process.env.VAPI_RECORDING_CONSENT_CONFIGURED !== "true" ||
          !process.env.S3_BUCKET)
      )
        return fail(
          "Recording requires verified Vapi recording-consent configuration and S3 storage",
          409,
        );
      const faq = await query<{ question: string; answer: string }>(
        "SELECT question,answer FROM faqs WHERE org_id=$1 ORDER BY created_at DESC LIMIT 50",
        [org],
      );
      const previous = await query<{
        support_assistant_id: string | null;
        sales_assistant_id: string | null;
      }>(
        "SELECT support_assistant_id,sales_assistant_id FROM organization_settings WHERE org_id=$1",
        [org],
      );
      const old = previous.rows[0];
      if (!old) return fail("Organization settings not found", 404);
      const common = {
        company: name,
        instructions,
        faqs: faq.rows,
        recording: input.recordingEnabled === true,
      };
      const supportId = await upsertAssistant(old.support_assistant_id, {
        ...common,
        greeting: support,
        kind: "support",
      });
      if (supportId)
        await query(
          "UPDATE organization_settings SET support_assistant_id=$1 WHERE org_id=$2",
          [supportId, org],
        );
      const salesId = await upsertAssistant(old.sales_assistant_id, {
        ...common,
        greeting: sales,
        kind: "sales",
      });
      await query("UPDATE organizations SET name=$1,timezone=$2 WHERE id=$3", [
        name,
        timezone,
        org,
      ]);
      await query(
        "UPDATE organization_settings SET instructions=$1,support_greeting=$2,sales_greeting=$3,allowed_start=$4,allowed_end=$5,recording_enabled=$6,support_assistant_id=coalesce($7,support_assistant_id),sales_assistant_id=coalesce($8,sales_assistant_id),updated_at=now() WHERE org_id=$9",
        [
          instructions,
          support,
          sales,
          start,
          end,
          input.recordingEnabled === true,
          supportId,
          salesId,
          org,
        ],
      );
      return json({ ok: true });
    }
    if (p === "faqs") {
      const question = string(input.question, 500),
        answer = string(input.answer, 3000);
      if (!question || !answer) return fail("Question and answer required");
      await query("INSERT INTO faqs(org_id,question,answer) VALUES($1,$2,$3)", [
        org,
        question,
        answer,
      ]);
      return json({ ok: true }, 201);
    }
    if (p === "faq-delete") {
      const result = await query(
        "DELETE FROM faqs WHERE id=$1 AND org_id=$2 RETURNING id",
        [string(input.id, 40), org],
      );
      if (!result.rowCount) return fail("FAQ not found", 404);
      return json({ ok: true });
    }
    if (p === "numbers") {
      const number = string(input.number, 20),
        providerId = string(input.providerId, 100),
        label = string(input.label, 100);
      if (!E164.test(number) || !/^[a-f0-9-]{36}$/i.test(providerId))
        return fail("Valid E.164 number and Vapi number ID required");
      const settings = await query<{ support_assistant_id: string | null }>(
        "SELECT support_assistant_id FROM organization_settings WHERE org_id=$1",
        [org],
      );
      if (providerMode() === "vapi" && !settings.rows[0]?.support_assistant_id)
        return fail("Save agent settings first", 409);
      const taken = await query(
        "SELECT id FROM phone_numbers WHERE provider_id=$1",
        [providerId],
      );
      if (taken.rowCount) return fail("Number is already connected", 409);
      const capability = await connectNumber(
        providerId,
        number,
        settings.rows[0].support_assistant_id || "",
      );
      await query(
        "INSERT INTO phone_numbers(org_id,number,provider_id,label,inbound_enabled,outbound_enabled) VALUES($1,$2,$3,$4,$5,$6)",
        [
          org,
          number,
          providerId,
          label,
          providerMode() === "vapi",
          capability.outboundEnabled,
        ],
      );
      return json({ ok: true }, 201);
    }
    if (p === "contacts") {
      const name = string(input.name, 120),
        phone = string(input.phone, 20),
        source = string(input.consentSource, 500);
      if (
        !name ||
        !E164.test(phone) ||
        !source ||
        input.consentConfirmed !== true
      )
        return fail(
          "Name, E.164 number and documented calling consent required",
        );
      const upserted = await query(
        "INSERT INTO contacts(org_id,name,phone,consent_at,consent_source) VALUES($1,$2,$3,now(),$4) ON CONFLICT(org_id,phone) DO UPDATE SET name=excluded.name,consent_at=excluded.consent_at,consent_source=excluded.consent_source WHERE contacts.opted_out_at IS NULL RETURNING id",
        [org, name, phone, source],
      );
      if (!upserted.rowCount)
        return fail("Contact has opted out and cannot be re-added", 409);
      return json({ ok: true }, 201);
    }
    if (p === "contact-optout") {
      const id = string(input.contactId, 40);
      const result = await query(
        "UPDATE contacts SET opted_out_at=coalesce(opted_out_at,now()) WHERE id=$1 AND org_id=$2 RETURNING id",
        [id, org],
      );
      if (!result.rowCount) return fail("Contact not found", 404);
      return json({ ok: true });
    }
    if (p === "campaigns") {
      const name = string(input.name, 120),
        numberId = string(input.numberId, 40);
      if (!name) return fail("Campaign name required");
      const number = await query(
        "SELECT id FROM phone_numbers WHERE id=$1 AND org_id=$2 AND ($3::boolean=false OR outbound_enabled=true)",
        [numberId, org, providerMode() === "vapi"],
      );
      if (!number.rowCount) return fail("Unknown company number", 404);
      const campaign = await query<{ id: string }>(
        "INSERT INTO campaigns(org_id,name,number_id) VALUES($1,$2,$3) RETURNING id",
        [org, name, numberId],
      );
      return json({ id: campaign.rows[0].id }, 201);
    }
    if (p === "campaign-contacts") {
      const campaignId = string(input.campaignId, 40),
        contactId = string(input.contactId, 40);
      const result = await query(
        "INSERT INTO campaign_contacts(campaign_id,contact_id) SELECT c.id,t.id FROM campaigns c JOIN contacts t ON t.id=$2 AND t.org_id=c.org_id AND t.consent_at IS NOT NULL AND t.opted_out_at IS NULL WHERE c.id=$1 AND c.org_id=$3 AND c.status='draft' ON CONFLICT DO NOTHING",
        [campaignId, contactId, org],
      );
      if (!result.rowCount) return fail("Campaign/contact not eligible", 409);
      return json({ ok: true }, 201);
    }
    if (p === "campaign-status") {
      const id = string(input.campaignId, 40),
        status = string(input.status, 20);
      if (!["active", "paused"].includes(status)) return fail("Invalid status");
      const result = await query(
        "UPDATE campaigns SET status=$1 WHERE id=$2 AND org_id=$3 RETURNING id",
        [status, id, org],
      );
      if (!result.rowCount) return fail("Campaign not found", 404);
      return json({ ok: true });
    }
    if (p === "dispatch") {
      if (providerMode() !== "vapi")
        return fail("Mock mode does not place calls", 409);
      const campaignId = string(input.campaignId, 40);
      const info = await query<{
        timezone: string;
        allowed_start: number;
        allowed_end: number;
        sales_assistant_id: string | null;
        number_id: string;
        provider_id: string;
      }>(
        "SELECT o.timezone,s.allowed_start,s.allowed_end,s.sales_assistant_id,n.id AS number_id,n.provider_id FROM campaigns c JOIN organizations o ON o.id=c.org_id JOIN organization_settings s ON s.org_id=c.org_id JOIN phone_numbers n ON n.id=c.number_id AND n.org_id=c.org_id AND n.outbound_enabled=true WHERE c.id=$1 AND c.org_id=$2 AND c.status='active'",
        [campaignId, org],
      );
      const config = info.rows[0];
      if (!config)
        return fail(
          "Active campaign with an outbound-capable number not found",
          404,
        );
      if (!config.sales_assistant_id)
        return fail("Save sales agent settings first", 409);
      if (
        !inCallingWindow(
          new Date(),
          config.timezone,
          config.allowed_start,
          config.allowed_end,
        )
      )
        return fail("Outside configured calling window", 409);
      const client = await db().connect();
      let contact: { id: string; phone: string } | undefined;
      try {
        await client.query("BEGIN");
        const claimed = await client.query<{ id: string; phone: string }>(
          "SELECT t.id,t.phone FROM campaign_contacts cc JOIN contacts t ON t.id=cc.contact_id WHERE cc.campaign_id=$1 AND cc.state='pending' AND t.org_id=$2 AND t.consent_at IS NOT NULL AND t.opted_out_at IS NULL ORDER BY t.created_at FOR UPDATE OF cc SKIP LOCKED LIMIT 1",
          [campaignId, org],
        );
        contact = claimed.rows[0];
        if (contact)
          await client.query(
            "UPDATE campaign_contacts SET state='dispatching' WHERE campaign_id=$1 AND contact_id=$2",
            [campaignId, contact.id],
          );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      if (!contact) return fail("No eligible pending contacts", 409);
      const call = await query<{ id: string }>(
        "INSERT INTO calls(org_id,campaign_id,contact_id,number_id,direction,customer_number,status) VALUES($1,$2,$3,$4,'outbound',$5,'dispatching') RETURNING id",
        [org, campaignId, contact.id, config.number_id, contact.phone],
      );
      try {
        const stillEligible = await query(
          "SELECT 1 FROM contacts WHERE id=$1 AND org_id=$2 AND consent_at IS NOT NULL AND opted_out_at IS NULL",
          [contact.id, org],
        );
        if (!stillEligible.rowCount) {
          await query(
            "UPDATE calls SET status='failed',ended_reason=$1 WHERE id=$2",
            ["Contact opted out before dispatch", call.rows[0].id],
          );
          await query(
            "UPDATE campaign_contacts SET state='skipped' WHERE campaign_id=$1 AND contact_id=$2",
            [campaignId, contact.id],
          );
          return fail("Contact opted out before dispatch", 409);
        }
        const providerId = await createOutboundCall(
          config.sales_assistant_id,
          config.provider_id,
          contact.phone,
        );
        await query(
          "UPDATE calls SET provider_call_id=$1,status='queued' WHERE id=$2",
          [providerId, call.rows[0].id],
        );
        await query(
          "UPDATE campaign_contacts SET state='dispatched' WHERE campaign_id=$1 AND contact_id=$2",
          [campaignId, contact.id],
        );
        return json({ id: call.rows[0].id, providerCallId: providerId }, 201);
      } catch (error) {
        await query(
          "UPDATE calls SET status='failed',ended_reason=$1 WHERE id=$2",
          [String(error).slice(0, 300), call.rows[0].id],
        );
        await query(
          "UPDATE campaign_contacts SET state='failed' WHERE campaign_id=$1 AND contact_id=$2",
          [campaignId, contact.id],
        );
        throw error;
      }
    }
    if (p === "call-review") {
      const callId = string(input.callId, 40),
        outcome = safeOutcome(input.outcome);
      if (!outcome) return fail("Choose a supported outcome");
      const due = input.callbackAt ? new Date(String(input.callbackAt)) : null;
      if (due && (!Number.isFinite(due.getTime()) || due <= new Date()))
        return fail("Callback must be in the future");
      const call = await query<{
        id: string;
        customer_number: string | null;
        contact_id: string | null;
      }>(
        "UPDATE calls SET outcome=$1 WHERE id=$2 AND org_id=$3 AND status='ended' RETURNING id,customer_number,contact_id",
        [outcome, callId, org],
      );
      if (!call.rowCount) return fail("Completed call not found", 404);
      if (outcome === "opt_out" && call.rows[0].customer_number)
        await query(
          "UPDATE contacts SET opted_out_at=now() WHERE org_id=$1 AND phone=$2",
          [org, call.rows[0].customer_number],
        );
      if (input.createLead === true && outcome !== "opt_out")
        await query(
          "INSERT INTO leads(org_id,call_id,phone,notes) VALUES($1,$2,$3,$4) ON CONFLICT(call_id) DO NOTHING",
          [
            org,
            callId,
            call.rows[0].customer_number,
            string(input.notes, 1000),
          ],
        );
      if (due) {
        await query(
          "INSERT INTO callbacks(org_id,call_id,due_at,notes) VALUES($1,$2,$3,$4)",
          [org, callId, due, string(input.notes, 1000)],
        );
      }
      if (input.handoff === true)
        await query(
          "INSERT INTO handoffs(org_id,call_id,reason) VALUES($1,$2,$3)",
          [org, callId, string(input.notes, 1000)],
        );
      return json({ ok: true });
    }
    if (p === "recording-retry") {
      const id = string(input.callId, 40);
      const found = await query<{
        provider_call_id: string;
        recording_key: string | null;
      }>(
        "SELECT c.provider_call_id,c.recording_key FROM calls c JOIN organization_settings s ON s.org_id=c.org_id WHERE c.id=$1 AND c.org_id=$2 AND c.recording_consented_at IS NOT NULL AND s.recording_enabled=true",
        [id, org],
      );
      if (!found.rowCount || !found.rows[0].provider_call_id)
        return fail("Consented recording not found", 404);
      if (found.rows[0].recording_key) return json({ ok: true });
      const key = await storeRecording(org, id, found.rows[0].provider_call_id);
      if (!key) return fail("Recording storage unavailable", 503);
      await query(
        "UPDATE calls SET recording_key=$1,recording_error=NULL WHERE id=$2 AND org_id=$3",
        [key, id, org],
      );
      return json({ ok: true });
    }
    if (p === "followup-status") {
      const id = string(input.id, 40),
        kind = string(input.kind, 20),
        status = string(input.status, 20);
      if (!(
        ["leads", "callbacks", "handoffs"].includes(kind) &&
        ["open", "done"].includes(status)
      ))
        return fail("Invalid follow-up update");
      const table =
        kind === "leads"
          ? "leads"
          : kind === "callbacks"
            ? "callbacks"
            : "handoffs";
      const result = await query(
        `UPDATE ${table} SET status=$1 WHERE id=$2 AND org_id=$3 RETURNING id`,
        [status, id, org],
      );
      if (!result.rowCount) return fail("Follow-up not found", 404);
      return json({ ok: true });
    }
    return fail("Not found", 404);
  } catch (error) {
    if (error instanceof SyntaxError) return fail("Invalid JSON", 400);
    const code = (error as { code?: string }).code;
    if (code === "22P02") return fail("Invalid identifier format", 400);
    if (code === "23505") return fail("Already exists", 409);
    if (error instanceof ProviderError) return fail(error.message, 502);
    return fail("Request failed", 500);
  }
}
