"use client";

import { useState } from "react";
import { Download, Search } from "lucide-react";
import { OUTCOME_OPTIONS } from "@/lib/prompt";
import {
  downloadWorkspaceCsv,
  ui,
  type ActionFn,
  type CallRecord,
  type WorkspaceData,
} from "./types";

export function CallsTab({
  data,
  busy,
  action,
}: {
  data: WorkspaceData;
  busy: boolean;
  action: ActionFn;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "all" | "inbound" | "outbound" | "needs_review" | "ended" | "failed"
  >("all");

  const filtered = data.calls.filter((call) => {
    if (filter === "inbound" && call.direction !== "inbound") return false;
    if (filter === "outbound" && call.direction !== "outbound") return false;
    if (
      filter === "needs_review" &&
      !(call.status === "ended" && !call.outcome)
    )
      return false;
    if (filter === "ended" && call.status !== "ended") return false;
    if (filter === "failed" && call.status !== "failed") return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (call.customer_number || "").toLowerCase().includes(q) ||
      (call.contact_name || "").toLowerCase().includes(q) ||
      (call.campaign_name || "").toLowerCase().includes(q) ||
      (call.transcript || "").toLowerCase().includes(q) ||
      (call.summary || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className={`${ui.card} flex flex-wrap items-center gap-3`}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${ui.field} pl-9`}
            placeholder="Search caller, campaign, summary, or transcript..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={`${ui.field} w-auto`}
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
        >
          <option value="all">All calls ({data.calls.length})</option>
          <option value="needs_review">
            Needs review ({data.analytics.needs_review})
          </option>
          <option value="inbound">Inbound ({data.analytics.inbound})</option>
          <option value="outbound">Outbound ({data.analytics.outbound})</option>
          <option value="ended">Ended ({data.analytics.ended})</option>
          <option value="failed">Failed ({data.analytics.failed})</option>
        </select>
        <button
          type="button"
          onClick={() => void downloadWorkspaceCsv("calls")}
          className={ui.buttonSecondary}
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {filtered.length ? (
        filtered.map((c) => (
          <CallCard key={c.id} call={c} busy={busy} action={action} />
        ))
      ) : (
        <div className={ui.card}>
          <p className="text-sm text-slate-500">
            No calls match your current filter.
          </p>
        </div>
      )}
    </div>
  );
}

function CallCard({
  call,
  busy,
  action,
}: {
  call: CallRecord;
  busy: boolean;
  action: ActionFn;
}) {
  const [outcome, setOutcome] = useState(call.outcome || "");
  const [callbackAt, setCallbackAt] = useState("");
  const [notes, setNotes] = useState(call.notes || "");
  const [createLead, setCreateLead] = useState(false);
  const [handoff, setHandoff] = useState(false);

  return (
    <details className={ui.card}>
      <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 font-semibold text-sm text-slate-950">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            {call.direction === "inbound" ? "Inbound" : "Outbound"} ·{" "}
            {call.contact_name
              ? `${call.contact_name} (${call.customer_number})`
              : call.customer_number || "Unknown caller"}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {call.status}
          </span>
          {call.outcome ? (
            <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-medium text-sky-800 capitalize">
              {call.outcome.replaceAll("_", " ")}
            </span>
          ) : call.status === "ended" ? (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              Needs review
            </span>
          ) : null}
        </div>
        <span className="text-xs font-normal text-slate-500">
          {new Date(call.created_at).toLocaleString()}
        </span>
      </summary>

      <div className="mt-4 space-y-3 text-sm text-slate-700">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
          <span>
            <strong>Campaign:</strong> {call.campaign_name || "Inbound / direct"}
          </span>
          <span>
            <strong>Cost:</strong>{" "}
            {call.cost !== null && call.cost !== undefined
              ? `$${Number(call.cost).toFixed(4)}`
              : "pending"}
          </span>
          {call.ended_reason && (
            <span>
              <strong>Ended reason:</strong> {call.ended_reason}
            </span>
          )}
        </div>

        {call.summary && (
          <p className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <strong className="text-slate-900">Summary:</strong> {call.summary}
          </p>
        )}

        {call.notes && (
          <p className="rounded-xl bg-sky-50/60 border border-sky-100 p-3 text-xs">
            <strong className="text-sky-900">Reviewer notes:</strong>{" "}
            {call.notes}
          </p>
        )}

        {call.transcript && (
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 border border-slate-200 p-3.5 font-sans text-xs leading-relaxed">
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
          <p className="text-amber-800 text-xs bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            Recording copy failed ({call.recording_error}).{" "}
            <button
              type="button"
              disabled={busy}
              className="font-semibold underline ml-1"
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
            className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const isoCallback = callbackAt
                ? new Date(callbackAt).toISOString()
                : null;
              const ok = await action(
                "call-review",
                {
                  callId: call.id,
                  outcome,
                  notes,
                  createLead,
                  handoff,
                  callbackAt: isoCallback,
                },
                "Review saved",
              );
              if (ok) {
                setCallbackAt("");
                setCreateLead(false);
                setHandoff(false);
              }
            }}
          >
            <label className="block space-y-1 text-xs font-semibold text-slate-700">
              <span>Outcome</span>
              <select
                className={ui.field}
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                required
              >
                <option value="">Choose outcome</option>
                {OUTCOME_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {v.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-semibold text-slate-700">
              <span>Callback time (optional)</span>
              <input
                className={ui.field}
                type="datetime-local"
                value={callbackAt}
                onChange={(e) => setCallbackAt(e.target.value)}
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">
              <span>Notes</span>
              <input
                className={ui.field}
                value={notes}
                maxLength={1000}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context for your sales or support team..."
              />
            </label>
            <div className="flex flex-wrap gap-4 text-xs text-slate-700 items-center">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={createLead}
                  onChange={(e) => setCreateLead(e.target.checked)}
                />
                Create lead
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={handoff}
                  onChange={(e) => setHandoff(e.target.checked)}
                />
                Human handoff
              </label>
            </div>
            <div className="sm:justify-self-end">
              <button disabled={busy} className={ui.button}>
                Save review
              </button>
            </div>
          </form>
        )}
      </div>
    </details>
  );
}
