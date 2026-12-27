"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

type Row = Record<string, any>;
type Data = {
  user: Row;
  company: Row;
  settings: Row;
  faqs: Row[];
  numbers: Row[];
  contacts: Row[];
  campaigns: Row[];
  calls: Row[];
  leads: Row[];
  callbacks: Row[];
  handoffs: Row[];
  analytics: Row;
  providerMode: "mock" | "vapi";
};
const tabs = [
  "Overview",
  "Company & agent",
  "FAQs",
  "Numbers",
  "Contacts",
  "Campaigns",
  "Calls",
  "Follow-ups",
] as const;
type Tab = (typeof tabs)[number];
const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-800";
const button =
  "rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50";
const card = "rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm";

export default function Workspace() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("Overview");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<Row>({});

  const refresh = useCallback(async () => {
    const res = await fetch("/api/app/bootstrap", { cache: "no-store" });
    if (res.ok) {
      const fresh = (await res.json()) as Data;
      setData(fresh);
      setSettings({
        company: fresh.company.name,
        timezone: fresh.company.timezone,
        instructions: fresh.settings.instructions,
        supportGreeting: fresh.settings.support_greeting,
        salesGreeting: fresh.settings.sales_greeting,
        allowedStart: fresh.settings.allowed_start,
        allowedEnd: fresh.settings.allowed_end,
        recordingEnabled: fresh.settings.recording_enabled,
      });
    } else {
      setData(null);
      if (res.status === 503) {
        setError("Database unavailable. Configure DATABASE_URL and run migrations.");
      }
    }
    setLoading(false);
  }, []);
  // Initial server data load; state updates happen after the fetch resolves.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);
  async function action(path: string, payload: Row, success = "Saved") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/app/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Request failed");
      setMessage(success);
      await refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function submit(
    path: string,
    build: (form: FormData) => Row,
    success?: string,
  ) {
    return async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const ok = await action(path, build(new FormData(form)), success);
      if (ok) form.reset();
    };
  }
  if (loading)
    return (
      <main
        id="main-content"
        className="min-h-screen flex items-center justify-center"
      >
        Loading workspace…
      </main>
    );
  if (!data) return <Auth onSignedIn={refresh} initialError={error} />;
  return (
    <main
      id="main-content"
      className="min-h-screen bg-[#f4f7fb] text-slate-900"
    >
      <header className="border-b border-slate-200 bg-white">
        <div className="site-shell flex min-h-20 items-center justify-between gap-4">
          <Link href="/">
            <Logo size="md" />
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-slate-500">
              {data.company.name} · {data.user.name}
            </span>
            <button
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                setData(null);
              }}
              className="font-semibold underline"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <div className="site-shell py-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-label mb-2">CallAgentix workspace</p>
            <h1 className="headline text-4xl">Your calling operation</h1>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${data.providerMode === "mock" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}
          >
            {data.providerMode === "mock"
              ? "SAFE MOCK MODE · no calls placed"
              : "VAPI MODE · live calls enabled"}
          </span>
        </div>
        <nav
          className="mb-6 flex flex-wrap gap-2"
          aria-label="Workspace sections"
        >
          {tabs.map((item) => (
            <button
              key={item}
              onClick={() => {
                setTab(item);
                setMessage("");
                setError("");
              }}
              className={`rounded-full border px-3 py-2 text-xs font-semibold ${tab === item ? "border-slate-950 bg-slate-950 text-white" : "border-slate-300 bg-white text-slate-700"}`}
            >
              {item}
            </button>
          ))}
        </nav>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
          >
            {message}
          </p>
        )}
        {tab === "Overview" && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                ["Calls", data.analytics.total],
                ["Ended", data.analytics.ended],
                ["Inbound", data.analytics.inbound],
                ["Minutes", data.analytics.minutes],
                ["Provider cost", `$${Number(data.analytics.cost).toFixed(2)}`],
              ].map(([label, value]) => (
                <div className={card} key={label}>
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-2 text-3xl font-bold">{value}</p>
                </div>
              ))}
            </div>
            <div className={card}>
              <h2 className="mb-3 text-lg font-semibold">Get started</h2>
              <ol className="list-inside list-decimal space-y-2 text-sm text-slate-700">
                <li>Set company details, instructions, and FAQs.</li>
                <li>Connect a Vapi number to route inbound support.</li>
                <li>
                  Add contacts with documented consent, then create a campaign.
                </li>
                <li>
                  Launch one eligible call at a time during your calling window.
                </li>
                <li>
                  Review transcripts and mark outcomes, leads, callbacks or
                  handoffs.
                </li>
              </ol>
            </div>
          </div>
        )}
        {tab === "Company & agent" && (
          <form
            className={`${card} max-w-3xl space-y-4`}
            onSubmit={(e) => {
              e.preventDefault();
              void action("settings", settings, "Company and agent saved");
            }}
          >
            <h2 className="text-lg font-semibold">Company and voice agents</h2>
            <Labeled label="Company">
              <input
                className={field}
                value={settings.company || ""}
                onChange={(e) =>
                  setSettings({ ...settings, company: e.target.value })
                }
                required
              />
            </Labeled>
            <Labeled label="Agent instructions">
              <textarea
                className={field}
                rows={5}
                value={settings.instructions || ""}
                onChange={(e) =>
                  setSettings({ ...settings, instructions: e.target.value })
                }
                placeholder="What should the agent know and how should it behave?"
              />
            </Labeled>
            <div className="grid gap-4 sm:grid-cols-2">
              <Labeled label="Support greeting">
                <input
                  className={field}
                  value={settings.supportGreeting || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      supportGreeting: e.target.value,
                    })
                  }
                  required
                />
              </Labeled>
              <Labeled label="Sales greeting">
                <input
                  className={field}
                  value={settings.salesGreeting || ""}
                  onChange={(e) =>
                    setSettings({ ...settings, salesGreeting: e.target.value })
                  }
                  required
                />
              </Labeled>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Labeled label="Timezone">
                <input
                  className={field}
                  value={settings.timezone || ""}
                  onChange={(e) =>
                    setSettings({ ...settings, timezone: e.target.value })
                  }
                  required
                />
              </Labeled>
              <Labeled label="Call from hour">
                <input
                  className={field}
                  type="number"
                  min="0"
                  max="23"
                  value={settings.allowedStart ?? 9}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      allowedStart: Number(e.target.value),
                    })
                  }
                />
              </Labeled>
              <Labeled label="Until hour">
                <input
                  className={field}
                  type="number"
                  min="1"
                  max="24"
                  value={settings.allowedEnd ?? 18}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      allowedEnd: Number(e.target.value),
                    })
                  }
                />
              </Labeled>
            </div>
            <label className="flex gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(settings.recordingEnabled)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    recordingEnabled: e.target.checked,
                  })
                }
              />{" "}
              Record calls only with Vapi consent plan
            </label>
            <p className="text-xs text-slate-500">
              Outbound calls are limited to weekdays in the configured company
              timezone. Recording needs a Vapi consent plan and private S3
              storage configured by the operator.
            </p>
            <button disabled={busy} className={button}>
              Save agents
            </button>
            <p className="text-xs text-slate-500">
              Support agent:{" "}
              {data.settings.support_assistant_id || "not provisioned"} · Sales
              agent: {data.settings.sales_assistant_id || "not provisioned"}
            </p>
          </form>
        )}
        {tab === "FAQs" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <form
              className={`${card} space-y-4`}
              onSubmit={submit(
                "faqs",
                (f) => ({
                  question: f.get("question"),
                  answer: f.get("answer"),
                }),
                "FAQ added. Save agents again to publish updated knowledge.",
              )}
            >
              <h2 className="text-lg font-semibold">Add knowledge</h2>
              <Labeled label="Question">
                <input className={field} name="question" required />
              </Labeled>
              <Labeled label="Answer">
                <textarea className={field} name="answer" rows={4} required />
              </Labeled>
              <button disabled={busy} className={button}>
                Add FAQ
              </button>
            </form>
            <div className={`${card} space-y-3`}>
              <h2 className="text-lg font-semibold">Knowledge base</h2>
              {data.faqs.length ? (
                data.faqs.map((f) => (
                  <div key={f.id} className="rounded-lg border p-3">
                    <p className="font-semibold">{f.question}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                      {f.answer}
                    </p>
                    <button
                      disabled={busy}
                      className="mt-2 text-xs font-semibold text-red-700 underline"
                      onClick={() =>
                        void action(
                          "faq-delete",
                          { id: f.id },
                          "FAQ deleted. Save agents again to publish updated knowledge.",
                        )
                      }
                    >
                      Delete FAQ
                    </button>
                  </div>
                ))
              ) : (
                <Empty />
              )}
            </div>
          </div>
        )}
        {tab === "Numbers" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <form
              className={`${card} space-y-4`}
              onSubmit={submit(
                "numbers",
                (f) => ({
                  number: f.get("number"),
                  providerId: f.get("providerId"),
                  label: f.get("label"),
                }),
                "Number connected",
              )}
            >
              <h2 className="text-lg font-semibold">Connect inbound number</h2>
              <p className="text-sm text-slate-600">
                Buy or import a number in Vapi first. Enter its Vapi phone
                number ID and E.164 number. Live mode assigns your support
                assistant. Free Vapi numbers are inbound only; campaigns need an
                outbound-capable imported number.
              </p>
              <Labeled label="Phone number">
                <input
                  className={field}
                  name="number"
                  placeholder="+14155550123"
                  required
                />
              </Labeled>
              <Labeled label="Vapi phone number ID">
                <input
                  className={field}
                  name="providerId"
                  placeholder="UUID from Vapi"
                  required
                />
              </Labeled>
              <Labeled label="Label">
                <input
                  className={field}
                  name="label"
                  placeholder="Main support line"
                />
              </Labeled>
              <button disabled={busy} className={button}>
                Connect number
              </button>
            </form>
            <div className={`${card} space-y-2`}>
              <h2 className="text-lg font-semibold">Numbers</h2>
              {data.numbers.length ? (
                data.numbers.map((n) => (
                  <div key={n.id} className="rounded-lg border p-3 text-sm">
                    <strong>{n.number}</strong> · {n.label || "Unlabeled"}
                    <p className="mt-1 text-xs text-slate-500">
                      {n.inbound_enabled
                        ? "Inbound routing configured"
                        : "Mock entry · no live routing"}
                      {n.outbound_enabled
                        ? " · Outbound capable"
                        : " · Inbound only"}
                    </p>
                  </div>
                ))
              ) : (
                <Empty />
              )}
            </div>
          </div>
        )}
        {tab === "Contacts" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <form
              className={`${card} space-y-4`}
              onSubmit={submit(
                "contacts",
                (f) => ({
                  name: f.get("name"),
                  phone: f.get("phone"),
                  consentSource: f.get("consentSource"),
                  consentConfirmed: f.get("consentConfirmed") === "on",
                }),
                "Consented contact saved",
              )}
            >
              <h2 className="text-lg font-semibold">Add consented contact</h2>
              <Labeled label="Name">
                <input className={field} name="name" required />
              </Labeled>
              <Labeled label="Phone">
                <input
                  className={field}
                  name="phone"
                  placeholder="+14155550123"
                  required
                />
              </Labeled>
              <Labeled label="Consent source">
                <input
                  className={field}
                  name="consentSource"
                  placeholder="Form name and date, or written request"
                  required
                />
              </Labeled>
              <label className="flex gap-2 text-sm">
                <input type="checkbox" name="consentConfirmed" required /> I
                confirm this person agreed to receive our calls.
              </label>
              <button disabled={busy} className={button}>
                Add contact
              </button>
            </form>
            <div className={`${card} space-y-2`}>
              <h2 className="text-lg font-semibold">Contacts</h2>
              {data.contacts.length ? (
                data.contacts.map((c) => (
                  <div key={c.id} className="rounded-lg border p-3 text-sm">
                    <strong>{c.name}</strong> · {c.phone}
                    <p className="mt-1 text-xs text-slate-500">
                      {c.opted_out_at
                        ? "Opted out"
                        : `Consent: ${c.consent_source}`}
                    </p>
                    {!c.opted_out_at && (
                      <button
                        disabled={busy}
                        className="mt-2 text-xs font-semibold text-red-700 underline"
                        onClick={() =>
                          void action(
                            "contact-optout",
                            { contactId: c.id },
                            "Contact opted out",
                          )
                        }
                      >
                        Mark opt-out
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <Empty />
              )}
            </div>
          </div>
        )}
        {tab === "Campaigns" && (
          <div className="space-y-5">
            <form
              className={`${card} max-w-xl space-y-4`}
              onSubmit={submit(
                "campaigns",
                (f) => ({ name: f.get("name"), numberId: f.get("numberId") }),
                "Campaign created",
              )}
            >
              <h2 className="text-lg font-semibold">Create sales campaign</h2>
              <Labeled label="Campaign name">
                <input className={field} name="name" required />
              </Labeled>
              <Labeled label="Calling number">
                <select className={field} name="numberId" required>
                  <option value="">Select number</option>
                  {data.numbers
                    .filter(
                      (n) => data.providerMode === "mock" || n.outbound_enabled,
                    )
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.number}
                      </option>
                    ))}
                </select>
              </Labeled>
              <button disabled={busy} className={button}>
                Create draft
              </button>
            </form>
            <div className="grid gap-4 lg:grid-cols-2">
              {data.campaigns.length ? (
                data.campaigns.map((c) => (
                  <div key={c.id} className={`${card} space-y-3`}>
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold">{c.name}</h3>
                      <span className="text-xs uppercase text-slate-500">
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {c.contacts} contacts
                    </p>
                    {c.status === "draft" && (
                      <form
                        onSubmit={submit(
                          "campaign-contacts",
                          (f) => ({
                            campaignId: c.id,
                            contactId: f.get("contactId"),
                          }),
                          "Contact added",
                        )}
                        className="flex gap-2"
                      >
                        <select className={field} name="contactId" required>
                          <option value="">Add contact</option>
                          {data.contacts
                            .filter((x) => !x.opted_out_at)
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.name} · {x.phone}
                              </option>
                            ))}
                        </select>
                        <button disabled={busy} className={button}>
                          Add
                        </button>
                      </form>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={busy}
                        className={button}
                        onClick={() =>
                          void action(
                            "campaign-status",
                            {
                              campaignId: c.id,
                              status:
                                c.status === "active" ? "paused" : "active",
                            },
                            "Campaign updated",
                          )
                        }
                      >
                        {c.status === "active" ? "Pause" : "Activate"}
                      </button>
                      {c.status === "active" && (
                        <button
                          disabled={busy || data.providerMode !== "vapi"}
                          className={button}
                          onClick={() =>
                            void action(
                              "dispatch",
                              { campaignId: c.id },
                              "Call requested from Vapi",
                            )
                          }
                        >
                          Call next eligible contact
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className={card}>
                  <Empty />
                </div>
              )}
            </div>
          </div>
        )}
        {tab === "Calls" && (
          <div className="space-y-4">
            {data.calls.length ? (
              data.calls.map((c) => (
                <CallCard key={c.id} call={c} busy={busy} action={action} />
              ))
            ) : (
              <div className={card}>
                <Empty />
              </div>
            )}
          </div>
        )}
        {tab === "Follow-ups" && (
          <div className="grid gap-4 lg:grid-cols-3">
            {(
              [
                ["Leads", data.leads],
                ["Callbacks", data.callbacks],
                ["Handoffs", data.handoffs],
              ] as [string, Row[]][]
            ).map(([title, rows]) => (
              <div className={`${card} space-y-2`} key={title}>
                <h2 className="text-lg font-semibold">{title}</h2>
                {rows.length ? (
                  rows.map((row) => (
                    <div key={row.id} className="rounded-lg border p-3 text-sm">
                      <p>
                        {row.phone || row.reason || row.notes || "Follow-up"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.status}{" "}
                        {row.due_at
                          ? `· ${new Date(row.due_at).toLocaleString()}`
                          : ""}
                      </p>
                      <button
                        disabled={busy}
                        className="mt-2 font-semibold underline"
                        onClick={() =>
                          void action(
                            "followup-status",
                            {
                              kind: title.toLowerCase(),
                              id: row.id,
                              status: row.status === "done" ? "open" : "done",
                            },
                            "Follow-up updated",
                          )
                        }
                      >
                        {row.status === "done" ? "Reopen" : "Mark done"}
                      </button>
                    </div>
                  ))
                ) : (
                  <Empty />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function Labeled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
function Empty() {
  return <p className="text-sm text-slate-500">Nothing here yet.</p>;
}
function CallCard({
  call,
  busy,
  action,
}: {
  call: Row;
  busy: boolean;
  action: (path: string, payload: Row, success?: string) => Promise<boolean>;
}) {
  return (
    <details className={card}>
      <summary className="cursor-pointer font-semibold">
        {call.direction === "inbound" ? "Inbound" : "Outbound"} ·{" "}
        {call.customer_number || "Unknown caller"}{" "}
        <span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-xs font-medium">
          {call.status}
        </span>
        <span className="ml-2 text-xs font-normal text-slate-500">
          {new Date(call.created_at).toLocaleString()}
        </span>
      </summary>
      <div className="mt-4 space-y-3 text-sm">
        <p>
          <strong>Outcome:</strong> {call.outcome || "Needs review"} ·{" "}
          <strong>Cost:</strong> {call.cost ?? "pending"}
        </p>
        {call.ended_reason && (
          <p>
            <strong>Ended:</strong> {call.ended_reason}
          </p>
        )}
        {call.summary && (
          <p>
            <strong>Summary:</strong> {call.summary}
          </p>
        )}
        {call.transcript && (
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans">
            {call.transcript}
          </pre>
        )}
        {call.recording_key && (
          <audio
            controls
            preload="none"
            src={`/api/recordings/${call.id}`}
            className="w-full"
          />
        )}
        {call.recording_error && (
          <p className="text-amber-700">
            Recording copy failed.{" "}
            <button
              className="font-semibold underline"
              onClick={() =>
                void action(
                  "recording-retry",
                  { callId: call.id },
                  "Recording copied",
                )
              }
            >
              Retry
            </button>
          </p>
        )}
        {call.status === "ended" && (
          <form
            className="grid gap-3 border-t pt-4 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              const rawCallback = String(f.get("callbackAt") || "");
              const callbackAt = rawCallback
                ? new Date(rawCallback).toISOString()
                : null;
              const ok = await action(
                "call-review",
                {
                  callId: call.id,
                  outcome: f.get("outcome"),
                  notes: f.get("notes"),
                  createLead: f.get("createLead") === "on",
                  handoff: f.get("handoff") === "on",
                  callbackAt,
                },
                "Review saved",
              );
              if (ok) form.reset();
            }}
          >
            <Labeled label="Outcome">
              <select
                className={field}
                name="outcome"
                defaultValue={call.outcome || ""}
                required
              >
                <option value="">Choose outcome</option>
                {[
                  "interested",
                  "not_interested",
                  "callback_requested",
                  "handoff_requested",
                  "opt_out",
                  "resolved",
                  "unresolved",
                ].map((v) => (
                  <option key={v} value={v}>
                    {v.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </Labeled>
            <Labeled label="Callback time (optional)">
              <input
                className={field}
                name="callbackAt"
                type="datetime-local"
              />
            </Labeled>
            <Labeled label="Notes">
              <input className={field} name="notes" />
            </Labeled>
            <div className="flex gap-4">
              <label>
                <input type="checkbox" name="createLead" /> Create lead
              </label>
              <label>
                <input type="checkbox" name="handoff" /> Human handoff
              </label>
            </div>
            <button disabled={busy} className={button}>
              Save review
            </button>
          </form>
        )}
      </div>
    </details>
  );
}
function Auth({
  onSignedIn,
  initialError = "",
}: {
  onSignedIn: () => Promise<void>;
  initialError?: string;
}) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(event.currentTarget);
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(f)),
    });
    const result = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(result.error || "Unable to sign in");
      return;
    }
    await onSignedIn();
  };
  return (
    <main id="main-content" className="min-h-screen bg-[#f4f7fb] px-4 py-12">
      <div className="mx-auto max-w-md">
        <Link href="/">
          <Logo size="md" />
        </Link>
        <div className={`${card} mt-8 space-y-5`}>
          <div>
            <p className="section-label mb-2">Workspace access</p>
            <h1 className="headline text-3xl">
              {mode === "register" ? "Create your account" : "Welcome back"}
            </h1>
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <>
                <Labeled label="Your name">
                  <input className={field} name="name" required />
                </Labeled>
                <Labeled label="Company">
                  <input className={field} name="company" required />
                </Labeled>
              </>
            )}
            <Labeled label="Email">
              <input className={field} name="email" type="email" required />
            </Labeled>
            <Labeled label="Password">
              <input
                className={field}
                name="password"
                type="password"
                minLength={mode === "register" ? 12 : 1}
                required
              />
            </Labeled>
            <button disabled={busy} className={`${button} w-full`}>
              {mode === "register" ? "Create account" : "Sign in"}
            </button>
          </form>
          <button
            className="text-sm font-semibold underline"
            onClick={() => {
              setMode(mode === "register" ? "login" : "register");
              setError("");
            }}
          >
            {mode === "register"
              ? "Already have an account? Sign in"
              : "New here? Create account"}
          </button>
        </div>
      </div>
    </main>
  );
}
