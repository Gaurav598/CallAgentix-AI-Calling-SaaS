# CallAgentix

CallAgentix is a Next.js workspace for AI voice support and consented outbound sales calling. The public site keeps its **scripted demonstration** and illustrative screens; production records are kept separately in PostgreSQL. No demo call, lead, callback, or appointment is inserted into production data.

## What works

- Company signup/login with salted scrypt password hashes, hashed 30-day HTTP-only session cookies, origin checks, input caps, login attempt limits, and automatic expired-record pruning.
- Company-scoped workspace in PostgreSQL (`Overview` analytics with 7-day trend & outcome breakdown + onboarding checklist, `Company & agent` with per-org voice/model/language/duration controls and live system prompt preview, categorized `FAQs` with search/edit and unpublished-changes badge, interactive local `Sandbox` with optional browser voice narration, `Numbers`, `Contacts` with bulk CSV import/export & opt-out suppression, `Campaigns` with draft CRUD/progress tracking/calling-window status, `Calls` with filters/CSV export/transcripts/range-streamed recordings, and `Follow-ups` with overdue indicators).
- Vapi adapter isolated in `lib/server/provider.ts`: saved assistants, inbound number routing, one-at-a-time outbound calls, atomic idempotent webhooks (with strict timestamp and null-safe cost parsing), call status, end-of-call transcripts, summaries, ended reasons, and provider costs.
- Public demo-request modal wired to `POST /api/inquiries` (saves to `demo_inquiries` in PostgreSQL with honeypot + rate limit when configured, or validates honestly in preview mode without a database).
- Consent source and timestamp required for outbound contacts. Explicit opt-out blocks re-adding and dispatch; calls are limited to weekdays and configured local hours. There is no automatic dialer or scheduler.
- Recording off by default. An Enterprise Vapi recording consent plan and private S3-compatible bucket are required to enable it. Only recordings with `compliance.recordingConsent.grantedAt` are copied into tenant-prefixed private object keys and served through an authenticated byte-range streaming route.
- Operational health endpoint at `GET /api/health` (used by Docker `HEALTHCHECK`) and hardened HTTP security headers in `next.config.mjs`.
- Public landing page with Server Component shell, interactive product module previews, hydration-safe multilingual showcase, and multi-scenario scripted demo player (Pause/Resume, Restart, tone mute, optional Web Speech narration, simulated webhook event log).
- **Safe mock mode** by default: workspace/database flows run, but outbound dispatch returns a clear error and inbound mock numbers are never marked live.

Leads, callbacks, handoffs, and call outcomes are created by a human reviewing a completed call. The AI is instructed not to claim a booking or follow-up it did not actually perform. Appointment booking and live human transfer are not implemented.

## Local setup

Requires Node.js 22+ and PostgreSQL 17+.

```bash
npm ci
cp .env.example .env.local
# Edit DATABASE_URL in .env.local; create that PostgreSQL database first.
export DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/callagentix'
npm run migrate
npm run dev
```

Open `http://localhost:3000/workspace`. Set `APP_BASE_URL=http://localhost:3000` and `PROVIDER_MODE=mock` in `.env.local` for local use. The migration runner applies numbered `db/*.sql` files once, under a PostgreSQL advisory lock. Run it before each deployment.

## Enable live Vapi calls

1. Deploy the app at a public HTTPS URL and set both `APP_BASE_URL` and `NEXT_PUBLIC_SITE_URL` to it.
2. Create a Vapi account with billing/calling enabled. Set its private API key as `VAPI_API_KEY` and `PROVIDER_MODE=vapi` on the server.
3. In Vapi, create a **Custom Credential** of type Bearer Token. Use header `Authorization`, enable the Bearer prefix, and set a long random token. Put its ID in `VAPI_WEBHOOK_CREDENTIAL_ID` and the same token in `VAPI_WEBHOOK_TOKEN`. The app provisions saved assistants with `https://YOUR_HOST/api/webhooks/vapi` as their server URL.
4. In the workspace, save company/agent settings to provision support and sales assistants. Buy or import a phone number in Vapi, then enter its E.164 number and **Vapi phone number ID** in Numbers. The app verifies the number with Vapi and assigns the support assistant for inbound calls. Free Vapi numbers are inbound-only; outbound campaigns require an outbound-capable imported number (for example Twilio/Telnyx or a supported BYO provider).
5. Add contacts only after documenting their permission to receive calls. Create a campaign, add contacts, activate it, and use **Call next eligible contact** during the configured local weekday window. Each click requests one live call; call status and transcripts come from authenticated Vapi events.
6. Verify one inbound call and one consented outbound call using numbers you control. Check Vapi webhook logs if the call appears in Vapi but not in CallAgentix.

Vapi server credentials on [saved assistants](https://docs.vapi.ai/server-url/server-authentication) are deliberate: Vapi may omit credentials for request-supplied transient assistant server URLs. Outbound payloads follow [Vapi outbound calling](https://docs.vapi.ai/calls/outbound-calling); number assignment uses [Update Phone Number](https://docs.vapi.ai/api-reference/phone-numbers/update). Call statuses and reports use [server events](https://docs.vapi.ai/server-url/events).

### Recording

Recording requires a Vapi **Enterprise** account with recording consent plan access. Set `VAPI_RECORDING_CONSENT_CONFIGURED=true` only after confirming that entitlement, and configure `S3_BUCKET`, `S3_REGION`, and server-side AWS credentials (or workload identity). The app provisions a stay-on-line recording consent plan and asks Vapi to record only after consent. Verify both accept and decline paths with a test call before enabling recording for any company. The app copies only consented recordings through Vapi's [authenticated artifact endpoint](https://docs.vapi.ai/assistants/retrieve-call-artifacts); transient signed URLs are never stored. See [Vapi recording consent plans](https://docs.vapi.ai/security-and-privacy/recording-consent-plan).

## Deployment

`Dockerfile` builds the standalone Next.js server and applies migrations on startup whenever `DATABASE_URL` is set (so standalone public-site previews still boot without a database). `docker-compose.yml` provides an example app + PostgreSQL deployment. Set `POSTGRES_PASSWORD` and all values in a noncommitted `.env`, then run `docker compose up --build`. For a public deployment, use managed PostgreSQL with backups, HTTPS/TLS, a private object bucket, secret management, and a durable app host. Set `APP_BASE_URL` to the public HTTPS origin; do not expose PostgreSQL publicly.

Environment variables are documented in [.env.example](.env.example). No API keys are checked in.

## API & database overview

Migrations in `db/` run automatically on container startup (when `DATABASE_URL` is set) or via `npm run migrate` under a PostgreSQL advisory lock:

- `db/001_init.sql` — organizations, users, sessions, login_attempts, organization_settings, faqs, phone_numbers, contacts, campaigns, campaign_contacts, calls, leads, callbacks, handoffs, webhook_events.
- `db/002_number_capabilities.sql` — `phone_numbers.outbound_enabled`.
- `db/003_flagship_features.sql` — per-org voice/model/language/duration settings, `knowledge_dirty`, FAQ categories & `updated_at`, `calls.notes`, `demo_inquiries`, and query indexes.

Route map:

- `GET /api/health` — app + PostgreSQL readiness (used by Docker `HEALTHCHECK`).
- `POST /api/inquiries` — public demo-request lead capture with honeypot and rate limiting.
- `GET /api/auth/me`, `POST /api/auth/register|login|logout` — scrypt auth with hashed 30-day HTTP-only sessions and origin checks.
- `GET /api/app/bootstrap` — tenant-scoped workspace payload, analytics trend, and capabilities.
- `GET /api/app/export?kind=calls|contacts|leads` — formula-safe RFC 4180 CSV export.
- `POST /api/app/{settings,faqs,faq-update,faq-delete,numbers,number-delete,contacts,contacts-import,contact-optout,campaigns,campaign-delete,campaign-contacts,campaign-contact-remove,campaign-status,dispatch,call-review,recording-retry,followup-status}` — authenticated workspace mutations.
- `GET /api/recordings/[id]` — authenticated private S3 byte-range audio streaming.
- `POST /api/webhooks/vapi` — Bearer-authenticated, atomically idempotent Vapi event handler.

## Validation

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

With PostgreSQL and the running server, `node scripts/http-smoke.mjs` verifies health, public inquiries, auth, custom voice/model/language settings, `knowledge_dirty` sync, FAQ CRUD, bulk CSV import/export, consent rejection/acceptance, opt-out suppression, draft campaign CRUD, mock dispatch safety, origin rejection, and multi-tenant isolation. All synthetic records are cleaned up automatically. `tests/core.test.ts` runs 8 tests covering salted scrypt hashing, calling windows, input/timestamp/cost validation, CSV parsing & formula-injection escaping, system prompt generation, webhook auth, Vapi API contracts, and idempotent PostgreSQL webhook persistence (preserving cost on null updates).

## Current limits before production launch

- Live Vapi calls and recording have not been verified without account credentials, a real number, public HTTPS endpoint, and (for recording) Enterprise consent entitlement and object storage.
- Campaign calling is intentionally manual, one contact per click. There is no bulk scheduler, queue worker, or automatic retry after a provider failure.
- Outcomes and follow-ups require human review; no calendar or CRM integration, live transfer, or appointment booking exists.
- Add jurisdiction-specific calling/recording policy review, retention/deletion rules, email verification and password reset, operational monitoring, and load testing before broad rollout.
