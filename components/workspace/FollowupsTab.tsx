"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import {
  downloadWorkspaceCsv,
  ui,
  type ActionFn,
  type WorkspaceData,
} from "./types";

export function FollowupsTab({
  data,
  busy,
  action,
}: {
  data: WorkspaceData;
  busy: boolean;
  action: ActionFn;
}) {
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "done">(
    "all",
  );
  const nowMs = new Date().getTime();

  const sections = [
    {
      title: "Leads",
      kind: "leads" as const,
      rows: data.leads.map((l) => ({
        id: l.id,
        primary: l.name || l.phone || "Lead",
        secondary: l.notes || l.call_outcome?.replaceAll("_", " ") || "",
        status: l.status,
        due_at: null as string | null,
      })),
    },
    {
      title: "Callbacks",
      kind: "callbacks" as const,
      rows: data.callbacks.map((cb) => ({
        id: cb.id,
        primary: cb.phone || "Scheduled callback",
        secondary: cb.notes || "",
        status: cb.status,
        due_at: cb.due_at,
      })),
    },
    {
      title: "Handoffs",
      kind: "handoffs" as const,
      rows: data.handoffs.map((h) => ({
        id: h.id,
        primary: h.phone || "Human handoff",
        secondary: h.reason || "",
        status: h.status,
        due_at: null as string | null,
      })),
    },
  ];

  return (
    <div className="space-y-4">
      <div className={`${ui.card} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-2">
          {(["all", "open", "done"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                statusFilter === s
                  ? "bg-slate-950 text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void downloadWorkspaceCsv("leads")}
          className={ui.buttonSecondary}
        >
          <Download className="w-3.5 h-3.5" /> Export leads CSV
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {sections.map((section) => {
          const filtered = section.rows.filter(
            (r) => statusFilter === "all" || r.status === statusFilter,
          );
          return (
            <div className={`${ui.card} space-y-3`} key={section.kind}>
              <h2 className="text-base font-semibold text-slate-950">
                {section.title} ({filtered.length})
              </h2>
              {filtered.length ? (
                filtered.map((row) => {
                  const overdue =
                    row.status === "open" &&
                    row.due_at !== null &&
                    new Date(row.due_at).getTime() < nowMs;
                  return (
                    <div
                      key={row.id}
                      className={`rounded-xl border p-3.5 text-sm space-y-1.5 ${
                        overdue
                          ? "border-amber-300 bg-amber-50/60"
                          : "border-slate-200 bg-slate-50/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-slate-950">
                          {row.primary}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            row.status === "done"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : overdue
                                ? "bg-amber-100 text-amber-900"
                                : "bg-white text-slate-600 border border-slate-200"
                          }`}
                        >
                          {overdue ? "overdue" : row.status}
                        </span>
                      </div>
                      {row.secondary && (
                        <p className="text-xs text-slate-600">
                          {row.secondary}
                        </p>
                      )}
                      {row.due_at && (
                        <p className="text-[11px] font-mono text-slate-500">
                          Due: {new Date(row.due_at).toLocaleString()}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        className="text-xs font-semibold text-slate-900 underline pt-1"
                        onClick={() =>
                          void action(
                            "followup-status",
                            {
                              kind: section.kind,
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
                  );
                })
              ) : (
                <p className="text-sm text-slate-500">Nothing here yet.</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
