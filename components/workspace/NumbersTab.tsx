"use client";

import { FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { ui, type ActionFn, type WorkspaceData } from "./types";

export function NumbersTab({
  data,
  busy,
  action,
}: {
  data: WorkspaceData;
  busy: boolean;
  action: ActionFn;
}) {
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await action(
      "numbers",
      {
        number: f.get("number"),
        providerId: f.get("providerId"),
        label: f.get("label"),
      },
      "Number connected",
    );
    if (ok) form.reset();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2 items-start">
      <form className={`${ui.card} space-y-4`} onSubmit={handleSubmit}>
        <h2 className="text-lg font-semibold text-slate-950">
          Connect inbound number
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Buy or import a number in Vapi first, then enter its E.164 phone
          number and Vapi phone number ID. In live mode this binds your support
          assistant automatically. Outbound campaigns require an
          outbound-capable imported number (Twilio, Telnyx, Vonage, or BYO).
        </p>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Phone number (E.164)</span>
          <input
            className={ui.field}
            name="number"
            placeholder="+14155550123"
            required
          />
        </label>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Vapi phone number ID (UUID)</span>
          <input
            className={ui.field}
            name="providerId"
            placeholder="00000000-0000-0000-0000-000000000000"
            required
          />
        </label>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Label</span>
          <input
            className={ui.field}
            name="label"
            placeholder="Main support line"
          />
        </label>

        <button disabled={busy} className={ui.button}>
          Connect number
        </button>
      </form>

      <div className={`${ui.card} space-y-3`}>
        <h2 className="text-lg font-semibold text-slate-950">
          Connected numbers ({data.numbers.length})
        </h2>
        {data.numbers.length ? (
          data.numbers.map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-slate-200 p-3.5 text-sm flex items-start justify-between gap-3"
            >
              <div>
                <p className="font-semibold text-slate-950">
                  {n.number} · {n.label || "Unlabeled"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {n.inbound_enabled
                    ? "Inbound routing configured"
                    : "Mock entry · no live routing"}
                  {n.outbound_enabled
                    ? " · Outbound capable"
                    : " · Inbound only"}
                </p>
                <p className="mt-1 text-[11px] font-mono text-slate-400">
                  ID: {n.provider_id}
                </p>
              </div>
              <button
                type="button"
                disabled={busy || n.campaign_count > 0}
                title={
                  n.campaign_count > 0
                    ? "Linked to existing campaigns"
                    : "Remove number"
                }
                onClick={() =>
                  void action("number-delete", { id: n.id }, "Number removed")
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No phone numbers connected yet.</p>
        )}
      </div>
    </div>
  );
}
