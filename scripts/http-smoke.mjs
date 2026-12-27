import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const base = process.env.SMOKE_BASE_URL || "http://localhost:3105";
const origin = new URL(base).origin;
const suffix = randomUUID().slice(0, 8);
const email = `smoke-${suffix}@example.com`;
let cookie = "";
let secondOrgId;
let inquiryId;

const request = async (path, method = "GET", data, useCookie = true) => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      origin,
      "content-type": "application/json",
      ...(useCookie && cookie ? { cookie } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const text = await response.text();
  let parsed = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // non-JSON response (e.g. CSV)
  }
  return { response, data: parsed };
};

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let orgId;
try {
  // Health endpoint
  const health = await request("/api/health", "GET", undefined, false);
  assert.equal(health.response.status, 200);
  assert.equal(health.data.database, "connected");

  // Public inquiry endpoint saves to DB
  const inquiry = await request(
    "/api/inquiries",
    "POST",
    {
      name: "Smoke Lead",
      email: `lead-${suffix}@example.com`,
      company: "Smoke Corp",
      useCase: "Both sales and support",
      message: "Smoke check",
      website: "",
    },
    false,
  );
  assert.equal(inquiry.response.status, 201);
  assert.equal(inquiry.data.saved, true);
  inquiryId = inquiry.data.id;

  // Unauthenticated workspace bootstrap rejected
  assert.equal(
    (await request("/api/app/bootstrap", "GET", undefined, false)).response
      .status,
    401,
  );

  // Registration
  const registration = await request(
    "/api/auth/register",
    "POST",
    {
      email,
      password: "test password 123",
      name: "Smoke User",
      company: "Smoke Company",
    },
    false,
  );
  assert.equal(
    registration.response.status,
    201,
    JSON.stringify(registration.data),
  );
  cookie = registration.response.headers.get("set-cookie")?.split(";")[0] || "";
  assert.ok(cookie.includes("callagentix_session"));

  const bootstrap = await request("/api/app/bootstrap");
  assert.equal(bootstrap.response.status, 200);
  assert.equal(bootstrap.data.providerMode, "mock");
  orgId = bootstrap.data.company.id;

  // Settings with custom voice, model, language, duration
  const settings = await request("/api/app/settings", "POST", {
    company: "Smoke Company",
    timezone: "Asia/Kolkata",
    instructions: "Answer support questions",
    supportGreeting: "Hello, support here",
    salesGreeting: "Hello, sales here",
    allowedStart: 9,
    allowedEnd: 18,
    recordingEnabled: false,
    voiceId: "Rohan",
    modelName: "gpt-4o-mini",
    language: "en-hi",
    maxDurationSeconds: 600,
  });
  assert.equal(settings.response.status, 200, JSON.stringify(settings.data));

  // Add FAQ -> marks knowledge_dirty = true
  assert.equal(
    (
      await request("/api/app/faqs", "POST", {
        question: "Hours?",
        answer: "9 to 5",
        category: "hours",
      })
    ).response.status,
    201,
  );
  let state = (await request("/api/app/bootstrap")).data;
  assert.equal(state.faqs.length, 1);
  assert.equal(state.settings.knowledge_dirty, true);
  assert.equal(state.settings.voice_id, "Rohan");

  // Update FAQ
  assert.equal(
    (
      await request("/api/app/faq-update", "POST", {
        id: state.faqs[0].id,
        question: "Support hours?",
        answer: "Mon-Fri 9 to 6 IST",
        category: "hours",
      })
    ).response.status,
    200,
  );

  // Re-save settings clears knowledge_dirty
  assert.equal(
    (
      await request("/api/app/settings", "POST", {
        company: "Smoke Company",
        timezone: "Asia/Kolkata",
        instructions: "Answer support questions",
        supportGreeting: "Hello, support here",
        salesGreeting: "Hello, sales here",
        allowedStart: 9,
        allowedEnd: 18,
        recordingEnabled: false,
        voiceId: "Rohan",
        modelName: "gpt-4o-mini",
        language: "en-hi",
        maxDurationSeconds: 600,
      })
    ).response.status,
    200,
  );
  state = (await request("/api/app/bootstrap")).data;
  assert.equal(state.settings.knowledge_dirty, false);

  // Consent rejection & acceptance
  assert.equal(
    (
      await request("/api/app/contacts", "POST", {
        name: "No Consent",
        phone: "+14155550101",
        consentSource: "form",
        consentConfirmed: false,
      })
    ).response.status,
    400,
  );
  assert.equal(
    (
      await request("/api/app/contacts", "POST", {
        name: "Consented",
        phone: "+14155550101",
        consentSource: "signup form 2026-10-11",
        consentConfirmed: true,
      })
    ).response.status,
    201,
  );

  // Bulk CSV import
  const csvImport = await request("/api/app/contacts-import", "POST", {
    csv: "name,phone,consent_source\nBulk One,+14155550102,Form 2026-10-12\nBad,123,Form",
    consentConfirmed: true,
  });
  assert.equal(csvImport.response.status, 201);
  assert.equal(csvImport.data.imported, 1);
  assert.equal(csvImport.data.errors.length, 1);

  // CSV export
  const exported = await request("/api/app/export?kind=contacts");
  assert.equal(exported.response.status, 200);
  assert.match(exported.data, /\+14155550102/);

  // Connect number
  const number = await request("/api/app/numbers", "POST", {
    number: "+14155550123",
    providerId: randomUUID(),
    label: "Test line",
  });
  assert.equal(number.response.status, 201, JSON.stringify(number.data));
  state = (await request("/api/app/bootstrap")).data;
  assert.equal(state.contacts.length, 2);
  assert.equal(state.numbers[0].inbound_enabled, false);

  // Origin check
  assert.equal(
    (
      await fetch(`${base}/api/app/faqs`, {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          cookie,
          "content-type": "application/json",
        },
        body: JSON.stringify({ question: "Invalid", answer: "Origin" }),
      })
    ).status,
    403,
  );

  // Draft campaign + contact add/remove + delete
  const draftCampaign = await request("/api/app/campaigns", "POST", {
    name: "Temp draft",
    numberId: state.numbers[0].id,
  });
  assert.equal(draftCampaign.response.status, 201);
  assert.equal(
    (
      await request("/api/app/campaign-contacts", "POST", {
        campaignId: draftCampaign.data.id,
        contactId: state.contacts[0].id,
      })
    ).response.status,
    201,
  );
  assert.equal(
    (
      await request("/api/app/campaign-contact-remove", "POST", {
        campaignId: draftCampaign.data.id,
        contactId: state.contacts[0].id,
      })
    ).response.status,
    200,
  );
  assert.equal(
    (
      await request("/api/app/campaign-delete", "POST", {
        campaignId: draftCampaign.data.id,
      })
    ).response.status,
    200,
  );

  // Active campaign + mock dispatch safety + opt-out prevents re-add
  const campaign = await request("/api/app/campaigns", "POST", {
    name: "Test campaign",
    numberId: state.numbers[0].id,
  });
  assert.equal(campaign.response.status, 201);
  const targetContact = state.contacts.find((c) => c.phone === "+14155550101");
  assert.equal(
    (
      await request("/api/app/campaign-contacts", "POST", {
        campaignId: campaign.data.id,
        contactId: targetContact.id,
      })
    ).response.status,
    201,
  );
  assert.equal(
    (
      await request("/api/app/campaign-status", "POST", {
        campaignId: campaign.data.id,
        status: "active",
      })
    ).response.status,
    200,
  );
  assert.equal(
    (
      await request("/api/app/dispatch", "POST", {
        campaignId: campaign.data.id,
      })
    ).response.status,
    409,
  );
  assert.equal(
    (
      await request("/api/app/contact-optout", "POST", {
        contactId: targetContact.id,
      })
    ).response.status,
    200,
  );
  // Opted-out contact cannot be silently re-added
  assert.equal(
    (
      await request("/api/app/contacts", "POST", {
        name: "Consented Again",
        phone: "+14155550101",
        consentSource: "attempt",
        consentConfirmed: true,
      })
    ).response.status,
    409,
  );

  // Multi-tenant isolation
  const other = await request(
    "/api/auth/register",
    "POST",
    {
      email: `other-${suffix}@example.com`,
      password: "test password 123",
      name: "Other User",
      company: "Other Company",
    },
    false,
  );
  assert.equal(other.response.status, 201);
  cookie = other.response.headers.get("set-cookie")?.split(";")[0] || "";
  const isolated = (await request("/api/app/bootstrap")).data;
  secondOrgId = isolated.company.id;
  assert.equal(isolated.contacts.length, 0);
  assert.equal(isolated.campaigns.length, 0);
  assert.equal(
    (await request("/api/app/faq-delete", "POST", { id: state.faqs[0].id }))
      .response.status,
    404,
  );
  assert.equal(
    (
      await request("/api/app/contact-optout", "POST", {
        contactId: targetContact.id,
      })
    ).response.status,
    404,
  );
  assert.equal(
    (
      await request("/api/app/campaign-status", "POST", {
        campaignId: campaign.data.id,
        status: "paused",
      })
    ).response.status,
    404,
  );

  console.log(
    "HTTP smoke passed: health, inquiries, auth, settings/voice/prompt sync, FAQ edit, CSV import/export, consent, opt-out guard, campaign CRUD, mock safety, tenant isolation",
  );
} finally {
  if (inquiryId) {
    await pool.query("DELETE FROM demo_inquiries WHERE id=$1", [inquiryId]);
  }
  for (const id of [orgId, secondOrgId]) {
    if (!id) continue;
    await pool.query("DELETE FROM users WHERE org_id=$1", [id]);
    await pool.query("DELETE FROM organizations WHERE id=$1", [id]);
  }
  await pool.end();
}
