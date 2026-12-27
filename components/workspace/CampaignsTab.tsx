"use client";

import { FormEvent } from "react";
import { Clock3, Trash2, X } from "lucide-react";
import { ui, type ActionFn, type WorkspaceData } from "./types";

function isWindowOpen(
  timezone: string,
  start: number,
  end: number,
): boolean {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      hourCycle: "h23",
      weekday: "short",
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === "hour")?.value);
    const day = parts.find((p) => p.type === "weekday")?.value;
    return day !== "Sat" && day !== "Sun" && hour >= start && hour < end;
  } catch {
    return false;
  }
}

export function CampaignsTab({
  data,
  busy,
  action,
}: {
  data: WorkspaceData;
  busy: boolean;
  action: ActionFn;
}) {
  const callableNumbers = data.numbers.filter(
    (n) => data.providerMode === "mock" || n.outbound_enabled,
  );
  const windowOpen = isWindowOpen(
    data.company.timezone,
    data.settings.allowed_start,
    data.settings.allowed_end,
  );

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await action(
      "campaigns",
      { name: f.get("name"), numberId: f.get("numberId") },
      "Campaign draft created",
    );
    if (ok) form.reset();
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <form
          className={`${ui.card} lg:col-span-5 space-y-4`}
          onSubmit={handleCreate}
        >
          <h2 className="text-lg font-semibold text-slate-950">
            Create sales campaign
          </h2>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Campaign name</span>
            <input
              className={ui.field}
              name="name"
              placeholder="Q4 Demo Follow-ups"
              required
            />
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Calling number</span>
            <select className={ui.field} name="numberId" required>
              <option value="">Select number</option>
              {callableNumbers.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.number} {n.label ? `· ${n.label}` : ""}
                </option>
              ))}
            </select>
          </label>
          {callableNumbers.length === 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {data.providerMode === "vapi"
                ? "Connect an outbound-capable imported Vapi number first (Twilio, Telnyx, Vonage, or BYO)."
                : "Connect a phone number in the Numbers tab first."}
            </p>
          )}
          <button
            disabled={busy || callableNumbers.length === 0}
            className={ui.button}
          >
            Create draft
          </button>
        </form>

        <div className={`${ui.card} lg:col-span-7 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-950">
              Calling window status
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                windowOpen
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              <Clock3 className="w-3.5 h-3.5" />
              {windowOpen ? "Open now" : "Closed right now"}
            </span>
          </div>
          <p className="text-sm text-slate-600">
            Weekday dispatch window:{" "}
            <strong className="text-slate-950">
              Mon–Fri, {String(data.settings.allowed_start).padStart(2, "0")}:00
              – {String(data.settings.allowed_end).padStart(2, "0")}:00
            </strong>{" "}
            ({data.company.timezone}). Each click places at most one live call
            in Vapi mode; mock mode blocks dispatch.
          </p>
        </div>
      </div>

      {data.campaigns.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.campaigns.map((c) => {
            const addedSet = new Set(c.contact_ids || []);
            const availableContacts = data.contacts.filter(
              (x) => !x.opted_out_at && !addedSet.has(x.id),
            );
            const assignedContacts = data.contacts.filter((x) =>
              addedSet.has(x.id),
            );
            const done = c.dispatched_count + c.failed_count + c.skipped_count;
            const pct = c.contacts > 0 ? Math.round((done / c.contacts) * 100) : 0;

            return (
              <div key={c.id} className={`${ui.card} space-y-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-base text-slate-950">
                      {c.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.number_phone || "Number removed"}
                      {c.number_label ? ` · ${c.number_label}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      c.status === "active"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : c.status === "paused"
                          ? "bg-amber-50 text-amber-800 border border-amber-200"
                          : "bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-slate-600 font-medium">
                    <span>{c.contacts} contacts total</span>
                    <span>{pct}% processed</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-900 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-1 text-center text-[11px]">
                    <StatChip label="Pending" value={c.pending_count} />
                    <StatChip label="Called" value={c.dispatched_count} />
                    <StatChip label="Failed" value={c.failed_count} />
                    <StatChip label="Skipped" value={c.skipped_count} />
                  </div>
                </div>

                {c.status === "draft" && (
                  <div className="space-y-2.5 border-t border-slate-100 pt-3">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const f = new FormData(form);
                        const ok = await action(
                          "campaign-contacts",
                          {
                            campaignId: c.id,
                            contactId: f.get("contactId"),
                          },
                          "Contact added to campaign",
                        );
                        if (ok) form.reset();
                      }}
                      className="flex gap-2"
                    >
                      <select className={ui.field} name="contactId" required>
                        <option value="">
                          {availableContacts.length
                            ? "Select eligible contact"
                            : "No more eligible contacts"}
                        </option>
                        {availableContacts.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name} · {x.phone}
                          </option>
                        ))}
                      </select>
                      <button
                        disabled={busy || availableContacts.length === 0}
                        className={ui.button}
                      >
                        Add
                      </button>
                    </form>

                    {assignedContacts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {assignedContacts.map((ct) => (
                          <span
                            key={ct.id}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] text-slate-800"
                          >
                            {ct.name}
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Remove ${ct.name}`}
                              onClick={() =>
                                void action(
                                  "campaign-contact-remove",
                                  { campaignId: c.id, contactId: ct.id },
                                  "Contact removed from draft",
                                )
                              }
                              className="text-slate-500 hover:text-red-700"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className={ui.button}
                      onClick={() =>
                        void action(
                          "campaign-status",
                          {
                            campaignId: c.id,
                            status: c.status === "active" ? "paused" : "active",
                          },
                          "Campaign updated",
                        )
                      }
                    >
                      {c.status === "active" ? "Pause" : "Activate"}
                    </button>
                    {c.status === "active" && (
                      <button
                        type="button"
                        disabled={
                          busy ||
                          data.providerMode !== "vapi" ||
                          c.pending_count === 0
                        }
                        className={ui.buttonSecondary}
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

                  {c.status === "draft" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          "campaign-delete",
                          { campaignId: c.id },
                          "Draft campaign deleted",
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-red-900"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete draft
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={ui.card}>
          <p className="text-sm text-slate-500">No campaigns created yet.</p>
        </div>
      )}
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-slate-50 border border-slate-100 py-1.5">
      <div className="font-bold tabular-nums text-slate-900">{value}</div>
      <div className="text-[10px] text-slate-500">{label}</div>
    </div>
  );
}
