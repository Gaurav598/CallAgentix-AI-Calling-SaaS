"use client";

import { FormEvent, useState } from "react";
import { Download, Search, Upload } from "lucide-react";
import {
  downloadWorkspaceCsv,
  ui,
  type ActionFn,
  type WorkspaceData,
} from "./types";

const SAMPLE_CSV =
  "name,phone,consent_source\nRiya Sharma,+919876543210,Website callback form 2026-10-12\nArjun Mehta,+14155550199,Written email consent 2026-10-15";

export function ContactsTab({
  data,
  busy,
  action,
}: {
  data: WorkspaceData;
  busy: boolean;
  action: ActionFn;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "eligible" | "opted_out">("all");
  const [csv, setCsv] = useState("");
  const [csvConsent, setCsvConsent] = useState(false);

  const filtered = data.contacts.filter((c) => {
    const isOptedOut = Boolean(c.opted_out_at);
    if (filter === "eligible" && isOptedOut) return false;
    if (filter === "opted_out" && !isOptedOut) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.consent_source || "").toLowerCase().includes(q)
    );
  });

  const handleAdd = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await action(
      "contacts",
      {
        name: f.get("name"),
        phone: f.get("phone"),
        consentSource: f.get("consentSource"),
        consentConfirmed: f.get("consentConfirmed") === "on",
      },
      "Consented contact saved",
    );
    if (ok) form.reset();
  };

  const handleImport = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = await action(
      "contacts-import",
      { csv, consentConfirmed: csvConsent },
      "CSV contacts processed",
    );
    if (ok) {
      setCsv("");
      setCsvConsent(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      <div className="lg:col-span-5 space-y-5">
        <form className={`${ui.card} space-y-3.5`} onSubmit={handleAdd}>
          <h2 className="text-lg font-semibold text-slate-950">
            Add consented contact
          </h2>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Name</span>
            <input className={ui.field} name="name" required />
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Phone (E.164)</span>
            <input
              className={ui.field}
              name="phone"
              placeholder="+919876543210"
              required
            />
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Consent source</span>
            <input
              className={ui.field}
              name="consentSource"
              placeholder="Form name and date, or written request"
              required
            />
          </label>
          <label className="flex gap-2 text-xs text-slate-700 items-start">
            <input
              type="checkbox"
              name="consentConfirmed"
              className="mt-0.5"
              required
            />
            <span>I confirm this person agreed to receive our calls.</span>
          </label>
          <button disabled={busy} className={ui.button}>
            Add contact
          </button>
        </form>

        <form className={`${ui.card} space-y-3.5`} onSubmit={handleImport}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-950 inline-flex items-center gap-2">
              <Upload className="w-4 h-4" /> Bulk CSV import
            </h2>
            <button
              type="button"
              onClick={() => setCsv(SAMPLE_CSV)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-950 underline"
            >
              Load sample
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Format: <code className="font-mono">name,phone,consent_source</code>{" "}
            (max 250 rows). Opted-out numbers are never re-enabled.
          </p>
          <textarea
            className={`${ui.field} font-mono text-xs`}
            rows={5}
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            placeholder={SAMPLE_CSV}
            required
          />
          <label className="flex gap-2 text-xs text-slate-700 items-start">
            <input
              type="checkbox"
              checked={csvConsent}
              onChange={(e) => setCsvConsent(e.target.checked)}
              className="mt-0.5"
              required
            />
            <span>
              I confirm every contact in this CSV gave documented calling
              consent.
            </span>
          </label>
          <button disabled={busy || !csv.trim()} className={ui.button}>
            Import CSV
          </button>
        </form>
      </div>

      <div className={`${ui.card} lg:col-span-7 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-950">
            Contacts ({filtered.length})
          </h2>
          <button
            type="button"
            onClick={() => void downloadWorkspaceCsv("contacts")}
            className={ui.buttonSecondary}
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${ui.field} pl-9`}
              placeholder="Search name, phone, or source..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className={`${ui.field} w-auto`}
            value={filter}
            onChange={(e) =>
              setFilter(e.target.value as "all" | "eligible" | "opted_out")
            }
          >
            <option value="all">All ({data.contacts.length})</option>
            <option value="eligible">
              Eligible ({data.analytics.eligible_contacts})
            </option>
            <option value="opted_out">
              Opted out ({data.analytics.opted_out_contacts})
            </option>
          </select>
        </div>

        {filtered.length ? (
          <div className="space-y-2.5">
            {filtered.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 p-3.5 text-sm flex items-start justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-slate-950">
                    {c.name}{" "}
                    <span className="font-mono text-xs font-normal text-slate-500">
                      {c.phone}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {c.opted_out_at
                      ? `Opted out ${new Date(c.opted_out_at).toLocaleDateString()}`
                      : `Consent: ${c.consent_source}`}
                  </p>
                </div>
                {c.opted_out_at ? (
                  <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 shrink-0">
                    Suppressed
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    className="text-xs font-semibold text-red-700 hover:text-red-900 underline shrink-0"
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
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            No contacts match your current filter.
          </p>
        )}
      </div>
    </div>
  );
}
