import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const base = process.env.SMOKE_BASE_URL || "http://localhost:3105";
const origin = new URL(base).origin;
const suffix = randomUUID().slice(0, 8);
const email = `smoke-${suffix}@example.com`;
let cookie = "";
let secondOrgId;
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
  return { response, data: await response.json() };
};
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let orgId;
try {
  assert.equal(
    (await request("/api/app/bootstrap", "GET", undefined, false)).response
      .status,
    401,
  );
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
  const settings = await request("/api/app/settings", "POST", {
    company: "Smoke Company",
    timezone: "Asia/Kolkata",
    instructions: "Answer support questions",
    supportGreeting: "Hello, support here",
    salesGreeting: "Hello, sales here",
    allowedStart: 9,
    allowedEnd: 18,
    recordingEnabled: false,
  });
  assert.equal(settings.response.status, 200, JSON.stringify(settings.data));
  assert.equal(
    (
      await request("/api/app/faqs", "POST", {
        question: "Hours?",
        answer: "9 to 5",
      })
    ).response.status,
    201,
  );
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
  const number = await request("/api/app/numbers", "POST", {
    number: "+14155550123",
    providerId: randomUUID(),
    label: "Test line",
  });
  assert.equal(number.response.status, 201, JSON.stringify(number.data));
  const state = (await request("/api/app/bootstrap")).data;
  assert.equal(state.faqs.length, 1);
  assert.equal(state.contacts.length, 1);
  assert.equal(state.numbers[0].inbound_enabled, false);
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
  const campaign = await request("/api/app/campaigns", "POST", {
    name: "Test campaign",
    numberId: state.numbers[0].id,
  });
  assert.equal(campaign.response.status, 201);
  assert.equal(
    (
      await request("/api/app/campaign-contacts", "POST", {
        campaignId: campaign.data.id,
        contactId: state.contacts[0].id,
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
        contactId: state.contacts[0].id,
      })
    ).response.status,
    200,
  );
  assert.equal((await request("/api/app/bootstrap")).data.calls.length, 0);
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
        contactId: state.contacts[0].id,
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
    "HTTP smoke passed: auth, company, FAQ, consent, number, campaign, mock safety, opt-out, tenant isolation",
  );
} finally {
  for (const id of [orgId, secondOrgId]) {
    if (!id) continue;
    await pool.query("DELETE FROM users WHERE org_id=$1", [id]);
    await pool.query("DELETE FROM organizations WHERE id=$1", [id]);
  }
  await pool.end();
}
