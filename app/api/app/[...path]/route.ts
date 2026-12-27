import { NextRequest, NextResponse } from "next/server";
import { currentUser, sameOrigin } from "@/lib/server/auth";
import { db, query } from "@/lib/server/db";
import {
  connectNumber,
  createOutboundCall,
  ProviderError,
  providerMode,
  recordingReady,
  storageConfigured,
  storeRecording,
  upsertAssistant,
} from "@/lib/server/provider";
import {
  E164,
  inCallingWindow,
  isUuid,
  isValidFaqCategory,
  isValidLanguage,
  isValidModel,
  isValidTimezone,
  isValidVoiceId,
  parseContactsCsv,
  safeOutcome,
  toCsv,
} from "@/lib/server/rules";

export const runtime = "nodejs";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status });
const fail = (error: string, status = 400) => json({ error }, status);
type Context = { params: Promise<{ path: string[] }> };
const body = async (req: NextRequest) =>
  (await req.json()) as Record<string, unknown>;
const str = (value: unknown, max = 5000) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export async function GET(req: NextRequest, { params }: Context) {
  try {
    const user = await currentUser();
    if (!user) return fail("Sign in required", 401);
    const org = user.org_id;
    const p = (await params).path.join("/");

    if (p === "bootstrap") {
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
        outcomes,
        daily,
      ] = await Promise.all([
        query("SELECT id,name,timezone FROM organizations WHERE id=$1", [org]),
        query(
          "SELECT instructions,support_greeting,sales_greeting,allowed_start,allowed_end,recording_enabled,voice_id,model_name,language,max_duration_seconds,knowledge_dirty,support_assistant_id,sales_assistant_id,updated_at FROM organization_settings WHERE org_id=$1",
          [org],
        ),
        query(
          "SELECT id,question,answer,category,created_at,updated_at FROM faqs WHERE org_id=$1 ORDER BY created_at DESC",
          [org],
        ),
        query(
          "SELECT n.id,n.number,n.provider_id,n.label,n.inbound_enabled,n.outbound_enabled,count(c.id)::int AS campaign_count FROM phone_numbers n LEFT JOIN campaigns c ON c.number_id=n.id WHERE n.org_id=$1 GROUP BY n.id ORDER BY n.created_at DESC",
          [org],
        ),
        query(
          "SELECT id,name,phone,consent_at,consent_source,opted_out_at,created_at FROM contacts WHERE org_id=$1 ORDER BY created_at DESC",
          [org],
        ),
        query(
          "SELECT c.id,c.name,c.status,c.number_id,n.number AS number_phone,n.label AS number_label,count(cc.contact_id)::int AS contacts,count(cc.contact_id) FILTER (WHERE cc.state='pending')::int AS pending_count,count(cc.contact_id) FILTER (WHERE cc.state='dispatched')::int AS dispatched_count,count(cc.contact_id) FILTER (WHERE cc.state='failed')::int AS failed_count,count(cc.contact_id) FILTER (WHERE cc.state='skipped')::int AS skipped_count,coalesce(array_agg(cc.contact_id) FILTER (WHERE cc.contact_id IS NOT NULL), '{}') AS contact_ids FROM campaigns c LEFT JOIN phone_numbers n ON n.id=c.number_id LEFT JOIN campaign_contacts cc ON cc.campaign_id=c.id WHERE c.org_id=$1 GROUP BY c.id,n.number,n.label ORDER BY c.created_at DESC",
          [org],
        ),
        query(
          "SELECT c.id,c.provider_call_id,c.direction,c.customer_number,c.status,c.ended_reason,c.transcript,c.summary,c.outcome,c.notes,c.cost,c.recording_key,c.recording_error,c.created_at,c.started_at,c.ended_at,cmp.name AS campaign_name,ct.name AS contact_name FROM calls c LEFT JOIN campaigns cmp ON cmp.id=c.campaign_id LEFT JOIN contacts ct ON ct.id=c.contact_id WHERE c.org_id=$1 ORDER BY c.created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT l.id,l.call_id,l.name,l.phone,l.status,l.notes,l.created_at,c.outcome AS call_outcome FROM leads l LEFT JOIN calls c ON c.id=l.call_id WHERE l.org_id=$1 ORDER BY l.created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT cb.id,cb.call_id,cb.due_at,cb.notes,cb.status,cb.created_at,c.customer_number AS phone FROM callbacks cb LEFT JOIN calls c ON c.id=cb.call_id WHERE cb.org_id=$1 ORDER BY cb.created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT h.id,h.call_id,h.reason,h.status,h.created_at,c.customer_number AS phone FROM handoffs h LEFT JOIN calls c ON c.id=h.call_id WHERE h.org_id=$1 ORDER BY h.created_at DESC LIMIT 100",
          [org],
        ),
        query(
          "SELECT count(*)::int AS total,count(*) FILTER (WHERE status='ended')::int AS ended,count(*) FILTER (WHERE status='failed')::int AS failed,count(*) FILTER (WHERE direction='inbound')::int AS inbound,count(*) FILTER (WHERE direction='outbound')::int AS outbound,count(*) FILTER (WHERE status='ended' AND outcome IS NULL)::int AS needs_review,coalesce(sum(cost),0)::numeric AS cost,round(coalesce(sum(extract(epoch FROM ended_at-started_at)),0)/60,1) AS minutes,(SELECT count(*)::int FROM leads WHERE org_id=$1 AND status='open') AS open_leads,(SELECT count(*)::int FROM callbacks WHERE org_id=$1 AND status='open') AS open_callbacks,(SELECT count(*)::int FROM handoffs WHERE org_id=$1 AND status='open') AS open_handoffs,(SELECT count(*)::int FROM contacts WHERE org_id=$1 AND consent_at IS NOT NULL AND opted_out_at IS NULL) AS eligible_contacts,(SELECT count(*)::int FROM contacts WHERE org_id=$1 AND opted_out_at IS NOT NULL) AS opted_out_contacts FROM calls WHERE org_id=$1",
          [org],
        ),
        query<{ outcome: string; count: number }>(
          "SELECT coalesce(outcome, 'unreviewed') AS outcome, count(*)::int AS count FROM calls WHERE org_id=$1 AND status='ended' GROUP BY outcome ORDER BY count DESC",
          [org],
        ),
        query<{ day: string; count: number }>(
          "SELECT to_char(d::date, 'YYYY-MM-DD') AS day, coalesce(count(c.id), 0)::int AS count FROM generate_series(current_date - interval '6 days', current_date, interval '1 day') AS d LEFT JOIN calls c ON c.org_id=$1 AND c.created_at::date = d::date GROUP BY d ORDER BY d",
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
        analytics: {
          ...analytics.rows[0],
          outcome_breakdown: outcomes.rows,
          daily_calls: daily.rows,
        },
        providerMode: providerMode(),
        capabilities: {
          recordingReady: recordingReady(),
          storageConfigured: storageConfigured(),
        },
      });
    }

    if (p === "export") {
      const kind = req.nextUrl.searchParams.get("kind") || "calls";
      if (kind === "calls") {
        const rows = await query(
          "SELECT created_at,direction,customer_number,status,outcome,ended_reason,cost,notes,summary FROM calls WHERE org_id=$1 ORDER BY created_at DESC LIMIT 2000",
          [org],
        );
        const csv = toCsv(
          [
            "created_at",
            "direction",
            "customer_number",
            "status",
            "outcome",
            "ended_reason",
            "cost",
            "notes",
            "summary",
          ],
          rows.rows.map((r) => [
            r.created_at,
            r.direction,
            r.customer_number,
            r.status,
            r.outcome,
            r.ended_reason,
            r.cost,
            r.notes,
            r.summary,
          ]),
        );
        return new NextResponse(csv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition":
              'attachment; filename="callagentix-calls.csv"',
            "Cache-Control": "private, no-store",
          },
        });
      }
      if (kind === "contacts") {
        const rows = await query(
          "SELECT name,phone,consent_source,consent_at,opted_out_at,created_at FROM contacts WHERE org_id=$1 ORDER BY created_at DESC LIMIT 5000",
          [org],
        );
        const csv = toCsv(
          [
            "name",
            "phone",
            "consent_source",
            "consent_at",
            "opted_out_at",
            "created_at",
          ],
          rows.rows.map((r) => [
            r.name,
            r.phone,
            r.consent_source,
            r.consent_at,
            r.opted_out_at,
            r.created_at,
          ]),
        );
        return new NextResponse(csv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition":
              'attachment; filename="callagentix-contacts.csv"',
            "Cache-Control": "private, no-store",
          },
        });
      }
      if (kind === "leads") {
        const rows = await query(
          "SELECT created_at,name,phone,status,notes FROM leads WHERE org_id=$1 ORDER BY created_at DESC LIMIT 2000",
          [org],
        );
        const csv = toCsv(
          ["created_at", "name", "phone", "status", "notes"],
          rows.rows.map((r) => [
            r.created_at,
            r.name,
            r.phone,
            r.status,
            r.notes,
          ]),
        );
        return new NextResponse(csv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition":
              'attachment; filename="callagentix-leads.csv"',
            "Cache-Control": "private, no-store",
          },
        });
      }
      return fail("Unsupported export type", 400);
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
      const name = str(input.company, 120);
      const instructions = str(input.instructions, 12000);
      const support = str(input.supportGreeting, 500);
      const sales = str(input.salesGreeting, 500);
      const timezone = str(input.timezone, 100);
      const start = Number(input.allowedStart);
      const end = Number(input.allowedEnd);
      const voiceId =
        input.voiceId !== undefined ? str(input.voiceId, 40) : "Elliot";
      const modelName =
        input.modelName !== undefined
          ? str(input.modelName, 40)
          : "gpt-4o-mini";
      const language =
        input.language !== undefined ? str(input.language, 20) : "en";
      const maxDurationSeconds =
        input.maxDurationSeconds !== undefined
          ? Number(input.maxDurationSeconds)
          : 900;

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
      if (!isValidTimezone(timezone)) return fail("Invalid timezone");
      if (!isValidVoiceId(voiceId)) return fail("Unsupported voice selection");
      if (!isValidModel(modelName)) return fail("Unsupported model selection");
      if (!isValidLanguage(language))
        return fail("Unsupported language selection");
      if (
        !Number.isInteger(maxDurationSeconds) ||
        maxDurationSeconds < 60 ||
        maxDurationSeconds > 3600
      )
        return fail("Max duration must be between 60 and 3600 seconds");

      if (input.recordingEnabled === true && !recordingReady())
        return fail(
          "Recording requires verified Vapi recording-consent configuration and S3 storage",
          409,
        );

      const faq = await query<{
        question: string;
        answer: string;
        category: string;
      }>(
        "SELECT question,answer,category FROM faqs WHERE org_id=$1 ORDER BY created_at DESC LIMIT 50",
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
        voiceId,
        model: modelName,
        language,
        maxDurationSeconds,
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

      const client = await db().connect();
      try {
        await client.query("BEGIN");
        await client.query(
          "UPDATE organizations SET name=$1,timezone=$2 WHERE id=$3",
          [name, timezone, org],
        );
        await client.query(
          "UPDATE organization_settings SET instructions=$1,support_greeting=$2,sales_greeting=$3,allowed_start=$4,allowed_end=$5,recording_enabled=$6,voice_id=$7,model_name=$8,language=$9,max_duration_seconds=$10,knowledge_dirty=false,support_assistant_id=coalesce($11,support_assistant_id),sales_assistant_id=coalesce($12,sales_assistant_id),updated_at=now() WHERE org_id=$13",
          [
            instructions,
            support,
            sales,
            start,
            end,
            input.recordingEnabled === true,
            voiceId,
            modelName,
            language,
            maxDurationSeconds,
            supportId,
            salesId,
            org,
          ],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      return json({ ok: true });
    }

    if (p === "faqs") {
      const question = str(input.question, 500);
      const answer = str(input.answer, 3000);
      const category =
        input.category !== undefined ? str(input.category, 40) : "general";
      if (!question || !answer) return fail("Question and answer required");
      if (!isValidFaqCategory(category)) return fail("Unsupported FAQ category");
      await query(
        "INSERT INTO faqs(org_id,question,answer,category) VALUES($1,$2,$3,$4)",
        [org, question, answer, category],
      );
      await query(
        "UPDATE organization_settings SET knowledge_dirty=true WHERE org_id=$1",
        [org],
      );
      return json({ ok: true }, 201);
    }

    if (p === "faq-update") {
      const id = str(input.id, 40);
      const question = str(input.question, 500);
      const answer = str(input.answer, 3000);
      const category =
        input.category !== undefined ? str(input.category, 40) : "general";
      if (!isUuid(id)) return fail("FAQ not found", 404);
      if (!question || !answer) return fail("Question and answer required");
      if (!isValidFaqCategory(category)) return fail("Unsupported FAQ category");
      const result = await query(
        "UPDATE faqs SET question=$1,answer=$2,category=$3,updated_at=now() WHERE id=$4 AND org_id=$5 RETURNING id",
        [question, answer, category, id, org],
      );
      if (!result.rowCount) return fail("FAQ not found", 404);
      await query(
        "UPDATE organization_settings SET knowledge_dirty=true WHERE org_id=$1",
        [org],
      );
      return json({ ok: true });
    }

    if (p === "faq-delete") {
      const id = str(input.id, 40);
      if (!isUuid(id)) return fail("FAQ not found", 404);
      const result = await query(
        "DELETE FROM faqs WHERE id=$1 AND org_id=$2 RETURNING id",
        [id, org],
      );
      if (!result.rowCount) return fail("FAQ not found", 404);
      await query(
        "UPDATE organization_settings SET knowledge_dirty=true WHERE org_id=$1",
        [org],
      );
      return json({ ok: true });
    }

    if (p === "numbers") {
      const number = str(input.number, 20);
      const providerId = str(input.providerId, 100);
      const label = str(input.label, 100);
      if (!E164.test(number) || !isUuid(providerId))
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
        settings.rows[0]?.support_assistant_id || "",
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

    if (p === "number-delete") {
      const id = str(input.id, 40);
      if (!isUuid(id)) return fail("Number not found", 404);
      const inUse = await query(
        "SELECT 1 FROM campaigns WHERE number_id=$1 AND org_id=$2 LIMIT 1",
        [id, org],
      );
      if (inUse.rowCount)
        return fail("Cannot remove a number linked to existing campaigns", 409);
      const result = await query(
        "DELETE FROM phone_numbers WHERE id=$1 AND org_id=$2 RETURNING id",
        [id, org],
      );
      if (!result.rowCount) return fail("Number not found", 404);
      return json({ ok: true });
    }

    if (p === "contacts") {
      const name = str(input.name, 120);
      const phone = str(input.phone, 20);
      const source = str(input.consentSource, 500);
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

    if (p === "contacts-import") {
      if (input.consentConfirmed !== true)
        return fail("Confirm calling consent before importing contacts");
      const csvText = str(input.csv, 100000);
      const parsed = parseContactsCsv(csvText, 250);
      if (!parsed.rows.length) {
        return fail(parsed.errors[0] || "No valid contacts found in CSV");
      }
      let imported = 0;
      let skippedOptedOut = 0;
      for (const row of parsed.rows) {
        const res = await query(
          "INSERT INTO contacts(org_id,name,phone,consent_at,consent_source) VALUES($1,$2,$3,now(),$4) ON CONFLICT(org_id,phone) DO UPDATE SET name=excluded.name,consent_at=excluded.consent_at,consent_source=excluded.consent_source WHERE contacts.opted_out_at IS NULL RETURNING id",
          [org, row.name, row.phone, row.consentSource],
        );
        if (res.rowCount) imported++;
        else skippedOptedOut++;
      }
      return json(
        {
          ok: true,
          imported,
          skippedOptedOut,
          errors: parsed.errors.slice(0, 20),
        },
        201,
      );
    }

    if (p === "contact-optout") {
      const id = str(input.contactId, 40);
      if (!isUuid(id)) return fail("Contact not found", 404);
      const result = await query(
        "UPDATE contacts SET opted_out_at=coalesce(opted_out_at,now()) WHERE id=$1 AND org_id=$2 RETURNING id",
        [id, org],
      );
      if (!result.rowCount) return fail("Contact not found", 404);
      return json({ ok: true });
    }

    if (p === "campaigns") {
      const name = str(input.name, 120);
      const numberId = str(input.numberId, 40);
      if (!name) return fail("Campaign name required");
      if (!isUuid(numberId)) return fail("Unknown company number", 404);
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

    if (p === "campaign-delete") {
      const id = str(input.campaignId, 40);
      if (!isUuid(id)) return fail("Campaign not found", 404);
      const result = await query(
        "DELETE FROM campaigns WHERE id=$1 AND org_id=$2 AND status='draft' RETURNING id",
        [id, org],
      );
      if (!result.rowCount)
        return fail("Only draft campaigns can be deleted", 409);
      return json({ ok: true });
    }

    if (p === "campaign-contacts") {
      const campaignId = str(input.campaignId, 40);
      const contactId = str(input.contactId, 40);
      if (!isUuid(campaignId) || !isUuid(contactId))
        return fail("Campaign/contact not eligible", 409);
      const result = await query(
        "INSERT INTO campaign_contacts(campaign_id,contact_id) SELECT c.id,t.id FROM campaigns c JOIN contacts t ON t.id=$2 AND t.org_id=c.org_id AND t.consent_at IS NOT NULL AND t.opted_out_at IS NULL WHERE c.id=$1 AND c.org_id=$3 AND c.status='draft' ON CONFLICT DO NOTHING",
        [campaignId, contactId, org],
      );
      if (!result.rowCount) return fail("Campaign/contact not eligible", 409);
      return json({ ok: true }, 201);
    }

    if (p === "campaign-contact-remove") {
      const campaignId = str(input.campaignId, 40);
      const contactId = str(input.contactId, 40);
      if (!isUuid(campaignId) || !isUuid(contactId))
        return fail("Campaign contact not found", 404);
      const result = await query(
        "DELETE FROM campaign_contacts cc USING campaigns c WHERE cc.campaign_id=c.id AND c.id=$1 AND c.org_id=$2 AND c.status='draft' AND cc.contact_id=$3 AND cc.state='pending' RETURNING cc.contact_id",
        [campaignId, org, contactId],
      );
      if (!result.rowCount)
        return fail("Only pending contacts in draft campaigns can be removed", 409);
      return json({ ok: true });
    }

    if (p === "campaign-status") {
      const id = str(input.campaignId, 40);
      const status = str(input.status, 20);
      if (!isUuid(id)) return fail("Campaign not found", 404);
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
      const campaignId = str(input.campaignId, 40);
      if (!isUuid(campaignId))
        return fail(
          "Active campaign with an outbound-capable number not found",
          404,
        );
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
      let providerId: string | null = null;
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
        providerId = await createOutboundCall(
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
        // Avoid falsely marking a call as failed if Vapi already placed it
        if (!providerId) {
          await query(
            "UPDATE calls SET status='failed',ended_reason=$1 WHERE id=$2",
            [String(error).slice(0, 300), call.rows[0].id],
          );
          await query(
            "UPDATE campaign_contacts SET state='failed' WHERE campaign_id=$1 AND contact_id=$2",
            [campaignId, contact.id],
          );
        }
        throw error;
      }
    }

    if (p === "call-review") {
      const callId = str(input.callId, 40);
      const outcome = safeOutcome(input.outcome);
      const notes = str(input.notes, 1000);
      if (!isUuid(callId)) return fail("Completed call not found", 404);
      if (!outcome) return fail("Choose a supported outcome");
      const due =
        typeof input.callbackAt === "string" && input.callbackAt
          ? new Date(input.callbackAt)
          : null;
      if (due && (!Number.isFinite(due.getTime()) || due <= new Date()))
        return fail("Callback must be in the future");
      const call = await query<{
        id: string;
        customer_number: string | null;
        contact_id: string | null;
      }>(
        "UPDATE calls SET outcome=$1,notes=CASE WHEN $2='' THEN notes ELSE $2 END WHERE id=$3 AND org_id=$4 AND status='ended' RETURNING id,customer_number,contact_id",
        [outcome, notes, callId, org],
      );
      if (!call.rowCount) return fail("Completed call not found", 404);
      if (outcome === "opt_out") {
        if (call.rows[0].contact_id) {
          await query(
            "UPDATE contacts SET opted_out_at=coalesce(opted_out_at,now()) WHERE org_id=$1 AND id=$2",
            [org, call.rows[0].contact_id],
          );
        }
        if (call.rows[0].customer_number) {
          await query(
            "UPDATE contacts SET opted_out_at=coalesce(opted_out_at,now()) WHERE org_id=$1 AND phone=$2",
            [org, call.rows[0].customer_number],
          );
        }
      }
      if (input.createLead === true && outcome !== "opt_out")
        await query(
          "INSERT INTO leads(org_id,call_id,phone,notes) VALUES($1,$2,$3,$4) ON CONFLICT(call_id) DO NOTHING",
          [org, callId, call.rows[0].customer_number, notes],
        );
      if (due) {
        await query(
          "INSERT INTO callbacks(org_id,call_id,due_at,notes) VALUES($1,$2,$3,$4)",
          [org, callId, due, notes],
        );
      }
      if (input.handoff === true)
        await query(
          "INSERT INTO handoffs(org_id,call_id,reason) VALUES($1,$2,$3)",
          [org, callId, notes],
        );
      return json({ ok: true });
    }

    if (p === "recording-retry") {
      const id = str(input.callId, 40);
      if (!isUuid(id)) return fail("Consented recording not found", 404);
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
      const id = str(input.id, 40);
      const kind = str(input.kind, 20);
      const status = str(input.status, 20);
      if (!isUuid(id)) return fail("Follow-up not found", 404);
      if (
        !(
          ["leads", "callbacks", "handoffs"].includes(kind) &&
          ["open", "done"].includes(status)
        )
      )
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
